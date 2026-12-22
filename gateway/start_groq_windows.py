"""Start the local EquaAI Gateway with a Groq free-tier configuration.

The API key is requested interactively and kept only in this process environment.
It is never written to disk or printed.
"""
from __future__ import annotations

import getpass
import os
import secrets
import json
import urllib.error
import urllib.request
from pathlib import Path
import runpy

MODEL_ID = "openai/gpt-oss-20b"
MODELS_URL = "https://api.groq.com/openai/v1/models"


def verify_groq_key(api_key: str) -> None:
    """Check credentials and model availability without sending a prompt."""
    request = urllib.request.Request(
        MODELS_URL,
        headers={"Authorization": "Bearer " + api_key,
                 "Content-Type": "application/json"},
        method="GET",
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code in (401, 403):
            raise SystemExit("Groq non ha accettato la chiave (401/403). Verificala nel pannello Groq.") from None
        raise SystemExit(f"Verifica Groq non riuscita (HTTP {exc.code}).") from None
    except (urllib.error.URLError, TimeoutError, ValueError, UnicodeDecodeError):
        raise SystemExit("Impossibile verificare Groq. Controlla la connessione e riprova.") from None

    available = {
        item.get("id") for item in payload.get("data", [])
        if isinstance(item, dict)
    }
    if MODEL_ID not in available:
        raise SystemExit(
            f"La chiave è valida, ma il modello {MODEL_ID} non risulta disponibile per questo account."
        )
    print(f"Verifica completata: chiave valida e modello {MODEL_ID} disponibile.")


ROOT = Path(__file__).resolve().parents[1]
SERVER = ROOT / "gateway" / "server.py"


def main() -> None:
    print("EquaAI — configurazione locale Groq")
    print("La chiave API non verrà salvata su disco né mostrata.")
    api_key = getpass.getpass("Incolla la chiave Groq (input nascosto): ").strip()
    if not api_key:
        raise SystemExit("Nessuna chiave inserita. Avvio annullato.")

    verify_groq_key(api_key)

    os.environ["EQUAAI_GATEWAY_TOKEN"] = secrets.token_urlsafe(32)
    os.environ["EQUAAI_GROQ_API_KEY"] = api_key
    os.environ["EQUAAI_PROVIDERS"] = json.dumps([{
        "id": "groq",
        "base_url": "https://api.groq.com/openai/v1",
        "api_key_env": "EQUAAI_GROQ_API_KEY",
        "models": [{"id": MODEL_ID, "free": True, "verified_on": "2026-12-22"}],
    }])

    print("\nGateway in avvio su http://127.0.0.1:8787")
    print("Token temporaneo per la chat desktop (copialo ora):")
    print(os.environ["EQUAAI_GATEWAY_TOKEN"])
    print("\nNon condividere il token. Per terminare premi CTRL+C.")
    os.chdir(ROOT)
    runpy.run_path(str(SERVER), run_name="__main__")


if __name__ == "__main__":
    main()
