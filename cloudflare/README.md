# EquaAI Cloudflare Gateway — private preview

This Worker is a private-preview adapter for the EquaAI mobile client. It is not a public multi-user service.

## Cloudflare Workers configuration

For the separate Worker named `equai-mobile-gateway`, connect this repository and use:

- Production branch: `main`
- Root directory: `cloudflare`
- Build command: leave empty
- Deploy command: `npx wrangler deploy`

The `cloudflare/` directory is included on `main`. GitHub Pages serves the frontend; this is the only Cloudflare Worker required by the current mobile prototype.

## Routes

- `GET /health`: health response without secrets.
- `GET /v1/providers`: reports whether the configured provider is ready.
- `POST /v1/chat/completions`: OpenAI-compatible chat endpoint.

## Required encrypted Worker secrets

Set these under **Workers & Pages → equai-mobile-gateway → Settings → Variables and Secrets**:

- `EQUAAI_GATEWAY_TOKEN`: a long, random access token.
- `GROQ_API_KEY`: Groq API key.

Set `GROQ_MODEL` as a Worker variable only after checking that the selected model is currently available to the account. Free model availability and quotas can change.

Do not put any secret in this repository, in the mobile client source, or in a public page. Do not send the token in chat.

## Free-only safeguards

- No paid Cloudflare bindings, databases, storage, or add-ons are configured here.
- Keep the Cloudflare account on its Free plan; do not enable paid add-ons.
- Provider use is subject to Groq's own free-tier quotas and terms; it is not unlimited.
- The Worker never returns provider keys.
- Browser CORS is limited to the EquaAI GitHub Pages origin.
- Request size, message count, and message length are bounded.
- A small in-memory per-IP limiter is included as a temporary preview safeguard. It is not persistent or globally consistent and is NOT sufficient for public launch.

## Important limitations before public release

This is a private-preview bridge, not the final anonymous public Gateway. Before opening it to everyone, add durable abuse controls, anonymous session issuance, stronger quotas, provider failover, privacy review, and automated security tests. Do not expose the development Gateway directly to the Internet.

## Deployment and verification

After deploying, test `/health` and `/v1/providers` before connecting the mobile client. Keep the Worker private-preview until authentication and abuse controls are improved.

No secrets are stored in this repository. No paid services are enabled by this configuration.
