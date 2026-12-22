"""Small, dependency-free probe for an EquaAI Gateway instance.

Usage: python tools/gateway_monitor.py http://127.0.0.1:8787
Exit code 0 means the process is healthy. Use --require-ready to also require
at least one configured provider.
"""
import argparse
import json
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.request import urlopen


def probe(base_url, path, timeout):
    started = time.monotonic()
    try:
        with urlopen(base_url.rstrip("/") + path, timeout=timeout) as response:
            payload = json.loads(response.read().decode("utf-8"))
            return {
                "http_status": response.status,
                "ok": bool(payload.get("ok", response.status < 400)),
                "latency_ms": round((time.monotonic() - started) * 1000, 1),
                "details": payload,
            }
    except HTTPError as exc:
        try:
            payload = json.loads(exc.read().decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            payload = {"message": "Gateway returned an HTTP error."}
        return {"http_status": exc.code, "ok": False,
                "latency_ms": round((time.monotonic() - started) * 1000, 1),
                "details": payload}
    except (URLError, TimeoutError, ValueError, OSError):
        return {"http_status": None, "ok": False,
                "latency_ms": round((time.monotonic() - started) * 1000, 1),
                "details": {"message": "Gateway unreachable or returned invalid JSON."}}


def main():
    parser = argparse.ArgumentParser(description="Check EquaAI Gateway health.")
    parser.add_argument("url", nargs="?", default="http://127.0.0.1:8787")
    parser.add_argument("--timeout", type=float, default=5.0)
    parser.add_argument("--require-ready", action="store_true")
    args = parser.parse_args()

    health = probe(args.url, "/health", args.timeout)
    readiness = probe(args.url, "/readyz", args.timeout)
    report = {"gateway": args.url, "health": health, "readiness": readiness}
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if not health["ok"] or (args.require_ready and not readiness["ok"]):
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
