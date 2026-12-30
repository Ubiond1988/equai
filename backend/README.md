# EquaAI Gateway — prototype 0.1

A small provider-neutral API foundation for the agreed EquaAI policy:

- **Free-first:** the router uses the local model first. An optional remote endpoint is eligible only when explicitly enabled and labelled `free` in private server configuration.
- **Local-first privacy:** remote requests are disabled by default. Every remote call, including an explicit `provider: remote` selection, requires `allow_remote: true` on that individual request. Selecting a provider alone is not consent.
- **Hybrid infrastructure:** local Ollama now; an OpenAI-compatible remote adapter can be configured later. Distributed volunteer nodes are not implemented yet.
- **Platform integration:** the Windows Tkinter client can connect in Gateway mode. The published PWA uses the separate Cloudflare demo Gateway by default; it is not automatically connected to this FastAPI service.

## Run on Windows, macOS or Linux

Python 3.10+ is recommended.

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\\Scripts\\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn equai_gateway.app:app --host 127.0.0.1 --port 8787
```

Install and start Ollama separately, then download a small model suitable for your hardware, for example `ollama pull qwen2.5:3b`. The default endpoint is `http://127.0.0.1:11434`.

Check `http://127.0.0.1:8787/health` and `http://127.0.0.1:8787/docs`.

## API example

Local-first request:

```bash
curl http://127.0.0.1:8787/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -d '{"messages":[{"role":"user","content":"Ciao, cos\\u00e8 EquaAI?"}],"provider":"auto"}'
```

If the local model is unavailable and the user explicitly agrees to remote processing for this request, send `"allow_remote": true`. The remote endpoint must also be enabled and configured as free by the operator. Provider values: `auto`, `local`, `remote`. The gateway never chooses a paid endpoint automatically.

## Optional remote provider

Only after reviewing the provider's current terms and free-tier quota, set the following environment variables in the server's private environment (not in the repository, browser or mobile bundle):

- `EQUAAI_ALLOW_REMOTE=true`
- `EQUAAI_REMOTE_BASE_URL=https://provider.example/v1`
- `EQUAAI_REMOTE_MODEL=provider-model-id`
- `EQUAAI_REMOTE_API_KEY=...`
- `EQUAAI_REMOTE_ACCESS_CLASS=free`

The `free` label is an operator assertion, not an independent verification by EquaAI. Free quotas, data retention and provider terms can change. If unsure, leave remote disabled. Never commit real keys.

## Security status and limitations

This is an early development gateway, not production-ready. It binds to localhost by default in the documented command. Before exposing it to a LAN or the internet, add authentication, TLS termination, per-user rate limits, request quotas, abuse controls, audit logging that excludes prompt content, secret management and a security review. Do not expose Ollama directly to the public internet. No conversation persistence or telemetry is implemented. No distributed compute node is implemented.
