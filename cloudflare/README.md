# EquaAI Cloudflare Gateway — private preview

This Worker is an initial, private-preview adapter for the mobile client. It is not yet a public multi-user service.

## Routes
- `GET /health`: health response without secrets.
- `GET /v1/providers`: reports whether the configured provider is ready.
- `POST /v1/chat/completions`: OpenAI-compatible chat endpoint.

## Required encrypted secrets
Set these in **Workers & Pages → equai-mobile-gateway → Settings → Variables and Secrets**:
- `EQUAAI_GATEWAY_TOKEN`: a long, random access token.
- `GROQ_API_KEY`: Groq API key.

Set `GROQ_MODEL` as a non-secret Worker variable in the Cloudflare dashboard (or in a local, uncommitted development vars file). Do not commit provider credentials. Verify that the selected model is available to the account before enabling chat; free model availability and quotas can change.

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

## Deploy using the Cloudflare dashboard
1. Create a Worker named `equai-mobile-gateway` on the Free plan.
2. Use the dashboard editor to paste `worker.js` from this folder, or deploy this folder with Wrangler from a trusted development environment.
3. Add the two encrypted secrets listed above.
4. Confirm the plan remains Free and no paid add-ons are enabled.
5. Test `/health` and `/v1/providers` before connecting the mobile client.
6. Keep the Worker private-preview until authentication and abuse controls are improved.

No Worker is deployed by this repository change. Deployment requires an explicit action in the user's Cloudflare account.
