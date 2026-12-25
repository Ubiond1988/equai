# EquaAI Cloudflare Gateway — private preview

This Worker is an initial, private-preview adapter for the mobile client. It is not yet a public multi-user service.

## Routes
- `GET /health`: health response without secrets.
- `GET /v1/providers`: reports whether the configured provider is ready.
- `POST /v1/chat/completions`: OpenAI-compatible chat endpoint.

## Workers Builds dashboard configuration

Keep the production branch set to `main`. Enable Preview Builds so commits from feature/fix branches create isolated Worker Previews rather than production deployments.

Use these separate commands in **Workers & Pages → equai-mobile-gateway → Settings → Builds**:

- **Build command:** leave empty (this Worker has no compilation step).
- **Deploy command:** `npx wrangler deploy` (production branch only).
- **Preview command:** `npx wrangler preview` (non-production branches only).
- **Root directory:** `cloudflare`.

Do not put `wrangler preview` in the Deploy command field. Cloudflare runs Deploy command for the production branch; Preview command is used for non-production branches. The repository pins Wrangler to `4.135.0`, the minimum version required by Worker Previews.

## Preview configuration and secrets

Worker Previews do not inherit production variables, secrets, or bindings. The Wrangler configuration includes an empty `[previews]` block because this Worker currently needs no separate resource bindings. Secrets still must be configured in Cloudflare.

In **Settings → Variables and Secrets**, switch the environment selector to **Previews Base** and add:

- `EQUAAI_GATEWAY_TOKEN`: a long, random access token (encrypted secret).
- `GROQ_API_KEY`: Groq API key (encrypted secret).
- `GROQ_MODEL`: a non-secret variable containing a model currently available to the account.

If you also intend to deploy the production Worker, configure the same required names under **Production** separately. Secrets are not stored in `wrangler.toml`, Git, or this README. Never paste secrets into chat or commit them. Verify the selected model and the provider's free-tier terms before enabling chat.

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
1. Confirm the production branch is `main`, Preview Builds are enabled, and the three command/root-directory fields above are correct.
2. Confirm the account remains on the Free plan; do not enable paid add-ons.
3. Configure the encrypted secrets and model variable under **Previews Base**.
4. Push to a non-production branch and confirm Cloudflare creates a Preview URL.
5. Test `/health` and `/v1/providers` before connecting the mobile client.
6. Keep the Worker private-preview until authentication and abuse controls are improved.

No Worker is deployed by this repository change. Deployment requires an explicit action in the user's Cloudflare account.
