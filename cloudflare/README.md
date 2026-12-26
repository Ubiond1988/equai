# EquaAI Cloudflare Gateway — private preview

This Worker uses Cloudflare Workers AI directly. Groq and third-party API keys are not required.

## Cloudflare Workers configuration

For the Worker named `equai-mobile-gateway`:

- Production branch: `main` (after merging this pull request)
- Root directory: `cloudflare`
- Build command: leave empty
- Deploy command: `npx wrangler deploy`

The Wrangler configuration declares the Workers AI binding as `AI`. After deployment, verify that the binding is present under the Worker Settings → Bindings. If Cloudflare's dashboard does not apply the Wrangler binding automatically, add a Workers AI binding named `AI` manually.

## Routes

- `GET /health`: health response.
- `GET /v1/models`: returns the configured Cloudflare Workers AI model.
- `GET /v1/providers`: checks whether the AI binding exists.
- `POST /v1/chat/completions`: OpenAI-compatible chat endpoint.

## Required configuration

- `EQUAAI_GATEWAY_TOKEN`: remains required to protect chat requests.
- Workers AI binding named `AI`: required for inference.
- `GROQ_API_KEY`: no longer required.
- `GROQ_MODEL`: no longer used.

Default model: `@cf/openai/gpt-oss-20b`.

## Free allocation and safeguards

Cloudflare documents a free allocation of 10,000 Neurons per day for Workers AI. On the Workers Free plan, requests stop when the daily allocation is exhausted; usage beyond it requires a Workers Paid plan. This is a limited free allowance, not unlimited inference. Check current Cloudflare pricing and model availability before launch.

The Gateway keeps its bearer-token check, request-size limits, message limits, CORS allowlist, and temporary in-memory per-IP limiter. This remains a private preview, not a production-ready public multi-user service.

## Deployment and verification

After merging and deploying, open `/health`, then `/v1/models` and `/v1/providers`. Confirm that `equai.provider` is `cloudflare-workers-ai` and `ready` is true. Then send a short authenticated test message.

Do not put the gateway token in the public repository or send it in chat.
