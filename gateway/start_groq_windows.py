"""Start the local EquaAI Gateway with a Groq free-tier configuration.

The API key is requested interactively and kept only in this process environment.
It is never written to disk or printed.
"""
from __future__ import annotations

import getpass
import os
import secrets
from pathlib import Path
import runpy

ROOT = Path(__file__).resolve().parents[1]
SERVER = ROOT / "gateway" / "server.py"


def main() -> None:
    print("EquaAI — configurazione locale Groq")
    print("La chiave API non verrà salvata su disco né mostrata.")
    api_key = getpass.getpass("Incolla la chiave Groq (input nascosto): ").strip()
    if not api_key:
        raise SystemExit("Nessuna chiave inserita. Avvio annullato.")

    os.environ["EQUAAI_GATEWAY_TOKEN"] = secrets.token_urlsafe(32)
    os.environ["EQUAAI_GROQ_API_KEY"] = api_key
    os.environ["EQUAAI_PROVIDERS"] = (
        '[{"id":"groq","base_url":"https://api.groq.com/openai/v1",'
        '"api_key_env":"EQUAAI_GROQ_API_KEY","models":['
        '{"id":"openai/gpt-oss-20b","free":true,"verified_on":"2026-12-22"}]}]'
    )

    print("\nGateway in avvio su http://127.0.0.1:8787")
    print("Token temporaneo per la chat desktop (copialo ora):")
    print(os.environ["EQUAAI_GATEWAY_TOKEN"])
    print("\nNon condividere il token. Per terminare premi CTRL+C.")
    os.chdir(ROOT)
    runpy.run_path(str(SERVER), run_name="__main__")


if __name__ == "__main__":
    main()
