"""EquaAI Universal AI Gateway: local development prototype.

Loopback-only by design. Not production-ready: deploy only after adding user
identity, persistent quotas, distributed rate limits, secret management, TLS
and a security review. Browser origins must be explicitly allowlisted.
"""
from __future__ import annotations

import json
import os
import secrets
import time
import threading
from datetime import datetime, timezone
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

HOST = "127.0.0.1"
PORT = int(os.environ.get("EQUAAI_GATEWAY_PORT", "8787"))
TOKEN = os.environ.get("EQUAAI_GATEWAY_TOKEN", "")
REQUEST_TIMEOUT = min(max(int(os.environ.get("EQUAAI_PROVIDER_TIMEOUT", "45")), 5), 120)
MAX_BODY = 1_000_000
MAX_MESSAGES = 50
MAX_MESSAGE_CHARS = 12_000
WINDOW_SECONDS = 60
MAX_REQUESTS_PER_WINDOW = 20
ALLOWED_ORIGINS = {
    item.strip() for item in os.environ.get(
        "EQUAAI_ALLOWED_ORIGINS",
        "http://localhost:8000,http://127.0.0.1:8000,https://localhost,capacitor://localhost"
    ).split(",") if item.strip()
}
_recent: dict[str, list[float]] = {}
_recent_lock = threading.Lock()
_STARTED_AT = time.time()


def load_providers() -> list[dict[str, Any]]:
    raw = os.environ.get("EQUAAI_PROVIDERS", "[]")
    try:
        providers = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise RuntimeError("EQUAAI_PROVIDERS must be valid JSON") from exc
    if not isinstance(providers, list):
        raise RuntimeError("EQUAAI_PROVIDERS must be a JSON array")
    result = []
    for provider in providers:
        if not isinstance(provider, dict):
            continue
        base = str(provider.get("base_url", "")).rstrip("/")
        key_env = str(provider.get("api_key_env", ""))
        models = provider.get("models", [])
        if not base.startswith("https://") or not key_env or not isinstance(models, list):
            continue
        api_key = os.environ.get(key_env, "")
        if not api_key:
            continue
        for model in models:
            if isinstance(model, dict) and model.get("free") is True and model.get("id"):
                result.append({
                    "provider": str(provider.get("id", "provider")),
                    "base_url": base,
                    "api_key": api_key,
                    "model": str(model["id"]),
                    "verified_on": str(model.get("verified_on", "")),
                })
    return result


class Handler(BaseHTTPRequestHandler):
    server_version = "EquaAI-Gateway-Dev/0.2"

    def log_message(self, fmt: str, *args: Any) -> None:
        print("EquaAI gateway:", fmt % args)

    def send_json(self, status: int, payload: dict[str, Any]) -> None:
        encoded = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        origin = self.headers.get("Origin", "")
        if origin in ALLOWED_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(encoded)

    def do_OPTIONS(self) -> None:
        origin = self.headers.get("Origin", "")
        if origin not in ALLOWED_ORIGINS:
            self.send_json(403, {"error": {"message": "Origin not allowed"}})
            return
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Max-Age", "600")
        self.end_headers()

    def authorized(self) -> bool:
        supplied = self.headers.get("Authorization", "")
        return bool(TOKEN) and secrets.compare_digest(supplied, "Bearer " + TOKEN)

    def rate_limited(self) -> bool:
        now = time.time()
        key = self.client_address[0]
        with _recent_lock:
            events = [t for t in _recent.get(key, []) if now - t < WINDOW_SECONDS]
            if len(events) >= MAX_REQUESTS_PER_WINDOW:
                _recent[key] = events
                return True
            events.append(now)
            _recent[key] = events
            return False

    def do_GET(self) -> None:
        if self.path == "/health":
            self.send_json(200, {
                "ok": True, "service": "EquaAI Gateway", "mode": "development",
                "uptime_seconds": max(0, int(time.time() - _STARTED_AT)),
                "timestamp": datetime.now(timezone.utc).isoformat(),
            })
        elif self.path == "/readyz":
            try:
                count = len(load_providers())
                ready = count > 0
                self.send_json(200 if ready else 503, {
                    "ok": ready, "service": "EquaAI Gateway",
                    "configured_free_models": count,
                    "message": "At least one provider is configured." if ready
                               else "No configured free provider is available.",
                })
            except RuntimeError:
                self.send_json(503, {"ok": False, "service": "EquaAI Gateway",
                                     "message": "Provider configuration is invalid."})
        elif self.path == "/v1/providers":
            try:
                providers = load_providers()
                public = [{"provider": p["provider"], "model": p["model"],
                           "pricing_class": "free-configured",
                           "verified_on": p["verified_on"]} for p in providers]
                self.send_json(200, {"selection": "automatic", "providers": public})
            except RuntimeError as exc:
                self.send_json(500, {"error": {"message": str(exc)}})
        else:
            self.send_json(404, {"error": {"message": "Not found"}})

    def do_POST(self) -> None:
        if self.path != "/v1/chat/completions":
            self.send_json(404, {"error": {"message": "Not found"}})
            return
        if not self.authorized():
            self.send_json(401, {"error": {"message": "Gateway token missing or invalid"}})
            return
        if self.rate_limited():
            self.send_json(429, {"error": {"message": "Development rate limit reached"}})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > MAX_BODY:
                self.send_json(413, {"error": {"message": "Request body missing or too large"}})
                return
            if "application/json" not in self.headers.get("Content-Type", "").lower():
                self.send_json(415, {"error": {"message": "Content-Type must be application/json"}})
                return
            request = json.loads(self.rfile.read(length).decode("utf-8"))
            if not isinstance(request, dict):
                self.send_json(400, {"error": {"message": "Request body must be a JSON object"}})
                return
            messages = request.get("messages")
            if not isinstance(messages, list) or not messages:
                self.send_json(400, {"error": {"message": "A non-empty messages array is required"}})
                return
            if len(messages) > MAX_MESSAGES:
                self.send_json(400, {"error": {"message": "Too many messages in request"}})
                return
            for message in messages:
                if not isinstance(message, dict):
                    self.send_json(400, {"error": {"message": "Each message must be a JSON object"}})
                    return
                if message.get("role") not in {"system", "user", "assistant"}:
                    self.send_json(400, {"error": {"message": "Unsupported message role"}})
                    return
                content = message.get("content")
                if not isinstance(content, str) or len(content) > MAX_MESSAGE_CHARS:
                    self.send_json(400, {"error": {"message": "Message content must be text within the size limit"}})
                    return
            candidates = load_providers()
            if not candidates:
                self.send_json(503, {"error": {"message": "No verified free provider is configured"}})
                return
        except (ValueError, UnicodeDecodeError, json.JSONDecodeError, RuntimeError) as exc:
            self.send_json(400, {"error": {"message": str(exc)}})
            return

        errors = []
        for candidate in candidates:
            payload = {"model": candidate["model"], "messages": messages, "stream": False}
            body = json.dumps(payload).encode("utf-8")
            req = urllib.request.Request(
                candidate["base_url"] + "/chat/completions",
                data=body,
                headers={"Content-Type": "application/json",
                         "Authorization": "Bearer " + candidate["api_key"]},
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT) as response:
                    data = json.loads(response.read().decode("utf-8"))
                if not isinstance(data, dict):
                    raise ValueError("Invalid provider response")
                data["equai_routing"] = {
                    "selection": "automatic", "provider": candidate["provider"],
                    "model": candidate["model"], "pricing_class": "free-configured",
                }
                self.send_json(200, data)
                return
            except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError,
                    ValueError, KeyError):
                errors.append("provider_unavailable")
        self.send_json(503, {
            "error": {"message": "No configured free provider is currently available"},
            "attempted_providers": len(errors),
        })


if __name__ == "__main__":
    if not TOKEN:
        raise SystemExit("Set EQUAAI_GATEWAY_TOKEN before starting the gateway.")
    print(f"EquaAI Gateway development server: http://{HOST}:{PORT}")
    print("Loopback-only. Do not expose this prototype to the Internet.")
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
