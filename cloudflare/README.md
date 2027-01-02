# EquaAI Cloudflare Gateway — public demo preview

La PWA è pubblicata separatamente su GitHub Pages: https://ubiond1988.github.io/equai/preview/mobile/index.html. Questo Worker è il solo endpoint API; non aprire il dominio del Gateway come interfaccia web.

This Worker uses Cloudflare Workers AI directly. Groq and third-party API keys are not required.

## Cloudflare Workers configuration

Deploy the Worker named `equai-mobile-gateway`:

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
- `POST /v1/search`: web search results with safe external URLs; DuckDuckGo is the no-key default, and Brave Search is used when `BRAVE_SEARCH_API_KEY` is configured. Direct searches containing detected personal contact details, labelled identifiers or credential-like values are rejected before any external provider is contacted.

## Required configuration

- `EQUAAI_GATEWAY_TOKEN`: not required in this temporary public demo mode.
- Workers AI binding named `AI`: required for inference.
- `GROQ_API_KEY`: no longer required.
- `GROQ_MODEL`: no longer used.
- `BRAVE_SEARCH_API_KEY`: optional Cloudflare Worker secret for Brave's structured web-search API. Without it, search uses DuckDuckGo and requires no key or paid account.

Default model: `@cf/openai/gpt-oss-20b`.

## Free allocation and safeguards

Cloudflare documents a free allocation of 10,000 Neurons per day for Workers AI. On the Workers Free plan, requests stop when the daily allocation is exhausted; usage beyond it requires a Workers Paid plan. This is a limited free allowance, not unlimited inference. Check current Cloudflare pricing and model availability before launch.

The Gateway owns the web-research pipeline for chat clients: it searches public web indexes (DuckDuckGo and Bing; optional Brave when configured), then attempts to read up to two public result pages and passes bounded page text to the model as untrusted context. The response exposes the providers, sources, and whether each page was actually read. The mobile app displays those same source records, avoiding a separate client-side search. Direct public HTTP(S) URLs are read through the same bounded reader.

This is broad public-web access, not unrestricted access to every website. EquaAI cannot bypass logins, paywalls, CAPTCHAs, robots or upstream blocks; pages that require client-side JavaScript, unsupported formats such as PDFs, very large pages, private/local hosts, or unavailable domains may not be readable. Redirects are manually revalidated and private destinations are rejected. Search providers can rate-limit or change their response formats, so live research remains best-effort and must report when sources could not be verified.

The Gateway does not require a bearer token in this temporary public demo mode. It keeps request-size limits, message limits, a CORS allowlist (GitHub Pages and Hoppscotch), and a temporary in-memory per-IP limiter (12 requests/minute per Worker isolate). The in-memory limiter is best-effort and can be bypassed across isolates; anyone who discovers the endpoint can use the Cloudflare Workers AI allocation. Use only for a short, monitored demo, then restore authentication or add Cloudflare Rate Limiting/WAF controls before public launch.

## Deployment and verification

After merging and deploying, open `/health`, then `/v1/models` and `/v1/providers`. Confirm that `equai.provider` is `cloudflare-workers-ai` and `ready` is true. Then send a short test message without an Authorization header.

Do not put the gateway token in the public repository or send it in chat.

## Project Manager: draft PR endpoint

Il Gateway può creare una PR draft tramite `POST /v1/project-manager/draft-pr`. Per abilitarlo configurare i secrets `EQUAAI_PM_TOKEN`, `GITHUB_APP_ID`, `GITHUB_APP_INSTALLATION_ID` e `GITHUB_APP_PRIVATE_KEY` sul Worker. Installare la GitHub App esclusivamente sul repository EquaAI con permessi Contents (read/write) e Pull requests (read/write). Non abilitare permessi amministrativi, Actions o Secrets.

L'endpoint accetta solo modifiche a file sotto `mobile/`, `docs/` e `cloudflare/`; crea branch `pm/*` e PR draft verso `main`. Nessun merge o deploy viene eseguito. Senza configurazione completa risponde 503.


## Privacy, prompt safety e limiti delle richieste

Il Gateway aggiunge una politica di sicurezza server-side alle istruzioni del client. Le richieste esplicite di re-identificazione, estrazione di dati personali/sanitari e divulgazione di segreti vengono trasformate in risposte sicure. Per le richieste di anonimizzazione, un filtro supplementare rimuove alcune corrispondenze esatte di identificativi presenti nel contesto. Questo filtro a pattern non garantisce anonimizzazione completa e non sostituisce controlli di accesso o una revisione della risposta.

Per evitare risposte troncate o rifiuti generici, il Gateway restituisce limiti espliciti:
- Corpo HTTP massimo: 256.000 byte.
- Massimo 30 messaggi.
- Massimo 8.000 caratteri per messaggio.
- Massimo 48.000 caratteri complessivi nei contenuti.

Gli errori distinguono i casi (`messages_required`, `too_many_messages`, `invalid_message`, `message_too_large`, `conversation_too_large`) e includono i limiti applicati. Le richieste soggette a controlli privacy non supportano streaming perché il filtro deve verificare la risposta completa prima di restituirla.

Per il registro di evidenze, limitazioni e test da ripetere consultare `docs/SECURITY_PRIVACY_REMEDIATION.md`.
