# EquaAI Universal AI Gateway — Architecture v0.1

## Accepted product decisions

| Area | Decision | Enforced in this prototype |
|---|---|---|
| Provider priority | Free-first | Local model first; optional remote adapter must be explicitly configured as free |
| Privacy | Local-first | Remote disabled by default; automatic remote fallback also requires per-request consent |
| Infrastructure | Hybrid | Local Ollama plus opt-in OpenAI-compatible remote endpoint; volunteer nodes are future work |
| Platforms | All | Platform-neutral HTTP API; clients are not yet integrated |

## Request flow

1. A client submits standard chat messages to `POST /v1/chat/completions`.
2. The gateway validates message roles, content length and requested routing mode.
3. In `auto`, it checks the local Ollama endpoint first.
4. If local inference is unavailable, remote fallback requires BOTH explicit operator configuration (endpoint, model, key and `EQUAAI_REMOTE_ACCESS_CLASS=free`) AND `allow_remote: true` on that request.
5. A direct `provider: remote` choice is an explicit user selection, but still requires the operator's free-only configuration.
6. If no eligible route exists, the gateway returns a clear service-unavailable error. It never silently purchases a paid request.
7. The response includes provider and privacy metadata so the client can disclose where processing occurred.

## Components

- `equai_gateway.config`: environment-based settings; no secrets are committed.
- `equai_gateway.providers`: Ollama native chat adapter and optional OpenAI-compatible adapter.
- `equai_gateway.router`: deterministic free-first router and transparent starter task classifier.
- `equai_gateway.app`: FastAPI endpoints `/health`, `/v1/models` and `/v1/chat/completions`.
- `tests/test_router.py`: routing policy tests with fake providers.

## Important boundaries

- A provider's free tier is not guaranteed by EquaAI. The `free` setting is an operator assertion based on current provider terms; quotas and policies can change.
- API keys belong only in the server's private environment or a future secrets manager. Never embed them in desktop/web/mobile bundles or commit them.
- Remote processing requires informed opt-in. The API has a per-request consent flag; clients must expose a clear consent control and provider/data-retention disclosure before production.
- This starter router does not yet compare model quality, discover live quotas, stream tokens, route images/audio, or maintain a dynamic model registry.
- The current task classifier uses transparent keyword heuristics, not an AI model.
- Distributed volunteer compute is intentionally not implemented until sandboxing, node identity, revocation, resource caps and security review are designed.

## Local development

See [backend/README.md](../backend/README.md). Run tests from `backend/` with:

```bash
python -m pip install -r requirements.txt
python -m pytest -q
```

## Production gates

Before any public deployment: authentication, TLS, per-account rate limits and quotas, request-size controls, abuse prevention, safe secret management, dependency scanning, security review, privacy notice, data-retention policy, observability without prompt logging, backup/restore and load testing. Bind to localhost during development; do not expose Ollama directly to the internet.
