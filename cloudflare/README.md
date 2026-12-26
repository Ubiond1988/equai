# EquaAI Cloudflare Gateway — private preview

This Worker is a private-preview adapter for the EquaAI mobile client. It is not a public multi-user service.

## Cloudflare Workers configuration

For the separate Worker named `equai-mobile-gateway`, use:

- Production branch: `main`
- Root directory: `cloudflare`
- Build command: leave empty
- Deploy command: `npx wrangler deploy`

GitHub Pages serves the frontend; this is the only Cloudflare Worker required by the current mobile prototype.

## Routes

- `GET /health`: health response without secrets.
- `GET /v1/models`: reads the live Groq model catalogue and returns only the active Free-plan chat models allowed by EquaAI.
- `GET /v1/providers`: verifies the Groq key, selected model and provider catalogue before declaring the provider ready.
- `POST /v1/chat/completions`: OpenAI-compatible chat endpoint.

## Required encrypted Worker secrets

Set these under **Workers & Pages → equai-mobile-gateway → Settings → Variables and Secrets**:

- `EQUAAI_GATEWAY_TOKEN`: a long, random access token.
- `GROQ_API_KEY`: Groq API key.

`GROQ_MODEL` is optional. When it is absent, EquaAI uses `openai/gpt-oss-20b`. The only allowed chat models are `openai/gpt-oss-20b` and `openai/gpt-oss-120b`. If an old or unsupported model ID is still configured, the Worker ignores that value and falls back to `openai/gpt-oss-20b`; it never sends that unsupported model to Groq. A supported model that is not available to the account is reported as unavailable instead of silently switching.

The model list is discovered from Groq at runtime; it is not copied from the repository. If the selected model is not returned for the key, the Gateway reports that it is unavailable instead of silently switching to a different model.

Do not put any secret in this repository, in the mobile client source, or in a public page. Do not send the token or API key in chat.

## Free-only safeguards and limits

- No paid Cloudflare bindings, databases, storage, or add-ons are configured here.
- Keep the Cloudflare account on its Free plan; do not enable paid add-ons.
- The allowlisted Groq model IDs are currently included in Groq's Free Plan rate-limit table. This is eligibility, not a guarantee of unlimited use. If the Groq organization is upgraded to a paid plan, provider billing terms may differ.
- Groq model availability and Free Plan quotas can change. Recheck the official model and rate-limit pages before changing the allowlist.
- The Worker never returns provider keys.
- Browser CORS is limited to the EquaAI GitHub Pages origin.
- Request size, message count, and message length are bounded.
- A small in-memory per-IP limiter is included as a temporary preview safeguard. It is not persistent or globally consistent and is NOT sufficient for public launch.

## Important limitations before public release

This is a private-preview bridge, not the final anonymous public Gateway. Before opening it to everyone, add durable abuse controls, anonymous session issuance, stronger quotas, provider failover, privacy review, and automated security tests. Do not expose the development Gateway directly to the Internet.

## Deployment and verification

After deploying, open `/health`, then `/v1/models` and `/v1/providers`. The first route proves that the Worker responds; the latter two verify the provider account and current model availability. Then send one short test message through the authenticated mobile chat.

No secrets are stored in this repository. No paid services are enabled by this configuration.
