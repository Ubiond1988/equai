# EquaAI Cloudflare Gateway — private preview

This Worker is an initial, private-preview adapter for the mobile client. It is not yet a public multi-user service.

## Cloudflare Builds configuration
For the separate Worker named `equai-mobile-gateway`, connect this repository and use:
- Production branch: `feat/cloudflare-mobile-gateway`
- Root directory: `cloudflare`
- Build command: empty (no build step required)
- Deploy command: `npx wrangler deploy`

Do not use `main` for this Worker: that branch does not contain this directory. Do not change the separate frontend Worker `equai` configuration. This Gateway must remain a separate Worker.

## Routes
- `GET /health`: health response without secrets.
- `GET /v1/providers`: reports whether the configured provider is ready.
- `POST /v1/chat/completions`: OpenAI-compatible chat endpoint.

## Required encrypted secrets
Set these in **Workers & Pages → equai-mobile-gateway → Settings → Variables and Secrets**:
- `EQUAAI_GATEWAY_TOKEN`: a long, random access token.
- `GROQ_API_KEY`: Groq API key.

The Groq model is configured in the Worker environment as `GROQ_MODEL`. Verify that the selected model is available to the account before enabling chat; free model availability and quotas can change.

## Free-only safeguards
- This configuration does not add paid bindings or paid products.
- Keep the Cloudflare account on the Free plan. Do not select an upgrade or paid add-on.
- Provider use is subject to Groq's own free-tier quotas and terms; it is not unlimited.
- The Worker never returns provider keys.
- Only the EquaAI GitHub Pages preview origin is allowed for browser CORS.
- Request size, message count, and message length are bounded.
- A small in-memory per-IP limiter is included as a temporary preview safeguard. It is not persistent or globally consistent and is NOT sufficient for a public launch.

## Important limitations before public release
This is a single-owner/private-preview bridge, not the final anonymous public Gateway. Before opening it to everyone, add durable abuse controls, anonymous session issuance, stronger quotas, provider failover, privacy review, and automated security tests. Do not put the Gateway token in source code or a public page. Do not share it in chat.

## Deployment and verification
After a successful Cloudflare deployment, test `/health` and `/v1/providers` before connecting the mobile client. Keep the Worker private-preview until authentication and abuse controls are improved.

No secrets are stored in this repository. No paid services are enabled by this change.
