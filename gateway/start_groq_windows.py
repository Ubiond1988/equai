"""Start the local EquaAI Gateway with an explicitly selected Groq model.

The API key is requested interactively and kept only in this process environment.
This helper does not save credentials, send a prompt, or certify pricing. The
operator must verify the model's current Free-tier eligibility in the Groq
console before confirming the setup.
"""
from __future__ import annotations

import getpass
import json
import os
import runpy
import secrets
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

MODELS_URL = "https://api.groq.com/openai/v1/models"
ROOT = Path(__file__).resolve().parents[1]
SERVER = ROOT / "gateway" / "server.py"


def fetch_groq_models(api_key: str) -> list[str]:
    """Return model IDs visible to this key; this does not reveal their prices."""
    if not isinstance(api_key, str) or not api_key.strip():
        raise SystemExit("Chiave Groq mancante. Verifica annullata.")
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
            raise SystemExit(
                "Groq non ha accettato la chiave (401/403). Verificala nel pannello Groq."
            ) from None
        raise SystemExit(f"Verifica Groq non riuscita (HTTP {exc.code}).") from None
    except (OSError, TimeoutError, ValueError, UnicodeDecodeError):
        raise SystemExit(
            "Impossibile verificare Groq. Controlla la connessione e riprova."
        ) from None

    if not isinstance(payload, dict) or not isinstance(payload.get("data"), list):
        raise SystemExit("Groq ha restituito un elenco modelli in formato inatteso.")

    model_ids = sorted({
        item["id"].strip() for item in payload["data"]
        if isinstance(item, dict) and isinstance(item.get("id"), str)
        and item["id"].strip()
    })
    if not model_ids:
        raise SystemExit("Nessun modello disponibile per questa chiave.")
    return model_ids


def build_provider_config(model_id: str, verified_on: str) -> str:
    """Build the gateway config after the operator's explicit Free-tier check."""
    if not isinstance(model_id, str) or not model_id.strip():
        raise ValueError("A non-empty model ID is required")
    if not isinstance(verified_on, str) or not verified_on.strip():
        raise ValueError("A verification date is required")
    return json.dumps([{
        "id": "groq",
        "base_url": "https://api.groq.com/openai/v1",
        "api_key_env": "EQUAAI_GROQ_API_KEY",
        "models": [{
            "id": model_id.strip(),
            "free": True,
            "verified_on": verified_on,
        }],
    }])


def main() -> None:
    print("EquaAI — configurazione locale Groq")
    print("La chiave API non verrà salvata su disco né mostrata.")
    api_key = getpass.getpass("Incolla la chiave Groq (input nascosto): ").strip()
    if not api_key:
        raise SystemExit("Nessuna chiave inserita. Avvio annullato.")

    available = fetch_groq_models(api_key)
    print("\nModelli visibili alla tua chiave (la visibilità NON indica che siano gratuiti):")
    for model_id in available:
        print(" - " + model_id)

    model_id = input("\nID esatto del modello da usare: ").strip()
    if model_id not in available:
        raise SystemExit("Modello non presente nell'elenco restituito da Groq. Avvio annullato.")

    print("\nPrima di continuare, controlla nel pannello Groq che:")
    print(" - il tuo account sia sul piano Free;")
    print(" - questo specifico modello sia utilizzabile entro le quote Free;")
    print(" - non sia attivo un piano a pagamento o un'opzione con addebito.")
    print("La verifica API /models NON può certificare prezzi, quote o fatturazione.")
    confirmation = input(
        "\nScrivi GRATUITO solo dopo aver verificato questi punti: "
    ).strip()
    if confirmation != "GRATUITO":
        raise SystemExit("Conferma non ricevuta. Nessuna richiesta al modello è stata inviata.")

    verified_on = datetime.now(timezone.utc).date().isoformat()
    os.environ["EQUAAI_GATEWAY_TOKEN"] = secrets.token_urlsafe(32)
    os.environ["EQUAAI_GROQ_API_KEY"] = api_key
    os.environ["EQUAAI_PROVIDERS"] = build_provider_config(model_id, verified_on)

    print("\nConfigurazione pronta. Nessun prompt è stato inviato durante la verifica.")
    print("Gateway in avvio su http://127.0.0.1:8787")
    print("Token temporaneo per la chat desktop (copialo ora):")
    print(os.environ["EQUAAI_GATEWAY_TOKEN"])
    print("\nNon condividere il token. Per terminare premi CTRL+C.")
    print("Il flag free=true registra la tua verifica manuale; non è un blocco tecnico degli addebiti.")
    os.chdir(ROOT)
    runpy.run_path(str(SERVER), run_name="__main__")


if __name__ == "__main__":
    main()
