# EquaAI AI Ecosystem — integration and free-first provider strategy

Last official-source verification: 2026-12-30.
Status: architecture and provider due-diligence document. This file does not enable API calls, activate accounts, add secrets, or claim runtime integration.

## 1. Executive decision

EquaAI should integrate the listed tools through a capability-based connector registry, not by embedding every consumer website or treating every free web plan as a free API.

The system will distinguish five kinds of integration:

1. Native API connector: EquaAI calls a documented API through a backend or local adapter.
2. Local runtime connector: EquaAI connects to a runtime on the user's own device/network.
3. Account-linked connector: the user authorizes access using OAuth or a scoped API key.
4. External-workspace handoff: EquaAI opens the official tool; the user works there and brings the result back.
5. Developer workflow tool: contributors use the service to build/test EquaAI, but it is not a runtime AI provider for EquaAI users.

A free consumer chat plan does not automatically grant API rights, API credits, automation access, or permission to embed the consumer website. Do not scrape logged-in web interfaces or reuse browser cookies.

## 2. Current EquaAI baseline verified in the repository

The repository already contains:

- backend/equai_gateway/providers.py: local Ollama adapter and one optional OpenAI-compatible remote adapter.
- backend/equai_gateway/router.py: transparent task classifier and free-first local/remote routing.
- backend/equai_gateway/config.py: remote requests require operator configuration marked free and per-request allow_remote.
- mobile/device-capabilities.mjs: browser feature detection and permission-triggered camera, location, NFC, Bluetooth, motion, USB, serial, HID, MIDI, screen capture, and media-preview flows.
- cloudflare/worker.js and cloudflare/web-browse.js: current public preview Gateway and web-browse/search functionality.

The backend is not yet a multi-provider catalogue. Its remote provider is a single configurable OpenAI-compatible endpoint. The mobile device module detects some browser APIs; it does not prove that native radio hardware, background processing, local models, or every vendor API is available.

Related repository architecture:
- docs/UNIVERSAL_AI_GATEWAY.md
- docs/UNIVERSAL_AI_GATEWAY_ARCHITECTURE.md
- docs/DEVICE_CAPABILITIES.md
- docs/NETWORK_FABRIC_ARCHITECTURE.md
- docs/P2P_ARCHITECTURE_AND_INTEGRATION_PLAN.md

## 3. Provider and tool assessment

The status below separates the provider's consumer offering from its actual developer integration path. Free allowances are quotas, not promises of permanent availability. Recheck terms and pricing before enabling a connector in production.

| Technology | Best EquaAI use | Integration path | Free-first assessment and important boundary |
|---|---|---|---|
| Google Gemini / Google AI Studio | Text, reasoning, multimodal understanding, structured output, speech, selected generation tools | Gemini Developer API adapter; AI Studio is the developer console/playground | Some models have a free API tier with model-specific limits. Current pricing lists Gemini 3.1 Flash-Lite as free-tier eligible. Free-tier content may be used to improve Google's products; never send confidential/private user content through that route by default. |
| ChatGPT | Optional alternative chat/research workspace; OpenAI model access if user separately enables API | External handoff to ChatGPT, or optional OpenAI API adapter | ChatGPT Free is a consumer service, not an API entitlement. ChatGPT and API billing are separate. Treat OpenAI API as paid unless a current account-specific credit grant is verified and capped. |
| Claude | Optional external assistant; optional API model for users who choose it | External handoff to claude.ai, or Anthropic Messages API adapter | Claude has a consumer Free plan, but Anthropic says the Claude API has no free tier or self-serve trial. Do not promise free API inference. |
| DeepSeek | Optional chat/reasoning provider | External handoff to DeepSeek chat, or OpenAI-compatible DeepSeek API adapter | The API is metered by input/output tokens and search/fetch calls. It is not a free API tier. Require explicit provider selection, user/admin key configuration, and a hard budget cap. |
| Microsoft Copilot | Optional external assistant, especially for Microsoft account workflows | External handoff only unless Microsoft publishes a supported API for the exact capability | Copilot Free is an end-user product with limited usage. Do not treat a Copilot Free subscription as an embeddable model API or scrape the logged-in website. |
| Perplexity | Web research/search alternative | External handoff, or optional Perplexity API adapter | The consumer free plan has limited Pro/Research usage. The API is pay-as-you-go and currently has no complimentary API credits. It must not be in automatic free fallback. |
| NotebookLM / Gemini Notebook API | User-owned research notebooks based on documents, URLs and YouTube sources | Account-linked Gemini Notebook API connector | The API is in Early Access Public Preview. It supports notebook/source management and ingestion of web pages, YouTube, text, Markdown and files. During preview it supports personal Google Accounts; Google Workspace accounts are not yet supported. Keep it optional and disclose preview stability/permissions. |
| Consensus | Scientific paper discovery, metadata, citations and research synthesis | Consensus API connector; optionally MCP where supported | API access is available on Free plans, but usage is drawn from the same monthly allowance as Consensus web and MCP use. Treat it as limited free, not unlimited. |
| Nano Banana (Gemini image models) | Image generation, editing and visual asset creation | Gemini image-generation API adapter or external AI Studio handoff | Do not assume the Gemini chat UI's free image quota is an API quota. The current Gemini API pricing page lists no Free Tier for Nano Banana image-generation models in the API. The older gemini-2.5-flash-image is deprecated and scheduled for shutdown on 2027-03-15; use a current model ID only after testing. |
| Adobe Firefly | Image generation/editing for users with Adobe access | Firefly Services API connector with server-side OAuth credentials; otherwise external handoff | Firefly API requires an Adobe Developer Console project, Client ID/Secret and server-side access token. No free API allowance is assumed. The user's Adobe plan and API entitlement must be checked before activation. |
| Leonardo.Ai | Image generation and creative assets | External handoff; optional Leonardo API adapter | The API is separate from the free/web subscription and requires purchased API credits under pay-as-you-go. The free website token allowance must not be presented as API credits. |
| Canva | Design editing, templates, export and user-owned assets | Canva Developers SDK / Connect APIs, OAuth and user-authorized design workflow; otherwise external handoff | Canva's APIs support integration with platforms, assets and designs. Access is account-authorized and capability-specific; this is not a generic free Canva AI inference endpoint. Use OAuth and only the scopes required. |
| Google Flow | Guided video creation and editing | External handoff/open Flow; import selected exported video into EquaAI | Current Help says users without a subscription can access basic generation/editing and 50 Flow credits per day, subject to age and supported-region requirements. Flow is a consumer creative workspace, not the same thing as an API endpoint. |
| Veo API (related to Flow) | Programmatic video generation if later needed | Separate Gemini API video adapter | Veo 3.1 API pricing currently has no Free Tier. Do not call it in the free-first automatic route. Keep it behind an explicit paid confirmation and spend ceiling. |
| Lara Translate | Translation of text and documents | Lara Translation API connector; external handoff for interactive translator features | The consumer Free plan advertises 60,000 characters/month across its app features, but API free usage is listed separately at up to 10,000 characters/month. Track the API allowance separately and pause at quota exhaustion. |
| ElevenLabs | Text-to-speech, voice generation and speech services | ElevenLabs API adapter using a restricted API key; optional external handoff | API endpoints are available on Free plans but consume account credits. The key can be restricted by endpoint/scope and quota. Never put the key in the PWA/APK or expose it in the public Gateway. |
| Whisper | Offline speech-to-text and multilingual transcription | Local desktop/server adapter; evaluate a mobile-native or WebAssembly port only after device tests | OpenAI Whisper code and weights are MIT-licensed and can run locally. It is not the paid OpenAI cloud API. CPU/RAM/storage requirements depend on the chosen model; use the device capability profile to select a suitable model. |
| Anarlog | Local meeting capture, transcripts and meeting notes | Desktop companion plus local CLI/MCP adapter; optional file export/import | The community app is MIT-licensed outside the separately licensed enterprise components. Its local CLI/MCP reads the app's local database without opening a network port. Best as an optional desktop companion, not a mandatory PWA dependency. Obtain meeting participants' consent and follow applicable recording rules. |
| GitHub Copilot Free | Developer productivity for EquaAI contributors | External developer tool in VS Code/GitHub; changes enter EquaAI through reviewed PRs | GitHub describes Copilot Free as a limited monthly allowance of completions/chat/agent features. It is not a runtime provider API for EquaAI users. Do not hard-code historical quota numbers. |
| Lovable | Rapid UI/prototype creation by contributors | Separate prototype workspace with GitHub sync/export; reviewed pull request into EquaAI | Free plan credits are for building/running Lovable projects, not general EquaAI inference. Treat it as a developer workflow. Do not allow direct unreviewed writes to main. |
| Ollama | Local text/multimodal model serving | Existing backend adapter; add health/model/capability discovery and optional local endpoints | First-choice local runtime when installed. Keep the local API on loopback or a trusted private network; never expose it directly to the public internet. |
| LM Studio | Alternative local model serving, especially on Windows/macOS/Linux desktops | OpenAI-compatible or native REST adapter using the local server | Its local server supports REST and OpenAI-compatible/Anthropic-compatible endpoints. Use the same provider interface as Ollama, with local-only defaults and explicit private-LAN sharing. |

### Corrections to the supplied list

- The stated Lara quota of 60,000 characters applies to the consumer Free plan; the API free allowance is separately documented as up to 10,000 characters/month.
- A free ChatGPT, Claude, DeepSeek or Perplexity web account does not grant free backend API access.
- Leonardo web credits do not equal Leonardo API credits.
- Google Flow credits are for the Flow workspace and do not make Veo API requests free.
- Nano Banana in a consumer app does not mean Nano Banana API generation is free.
- The historic GitHub Copilot Free allowance should not be hard-coded; query the current plan/usage documentation instead.
- Treat all numeric quotas as time-stamped configuration data, not constants in frontend code.

## 4. EquaAI connector architecture

Add a provider-neutral capability registry and connector layer:

    PWA / Android / Desktop
             |
       Capability & Consent UI
             |
       EquaAI Task Dispatcher
             |
       Policy + Cost + Privacy Router
             |
       Provider Registry
         |       |        |          |
       Local   Free API   BYOK/API   External Handoff
         |       |        |          |
       Ollama  Gemini*   OpenAI     ChatGPT
       LM      Consensus Anthropic  Claude
       Studio  Lara API  DeepSeek   Copilot
       Whisper ElevenLabs Perplexity Flow
       local   (quota)    Firefly    Canva
                         Leonardo  Lovable
                         Veo API

The registry should distinguish provider (who processes data), model/tool (what performs the task), capability (what task is supported), execution location (device, private LAN, provider cloud, external UI) and billing class (local, verified free quota, paid, unknown).

Suggested provider metadata:

- id, display_name, connector_type, capabilities[], modalities[]
- execution_scope: local, private_lan, provider_cloud, external_ui
- auth_mode: none, user_oauth, user_api_key, admin_secret, local_endpoint
- billing_class: local_no_api_fee, verified_free_limited, paid_metered, paid_subscription, external_only, unknown
- quota_unit, quota_limit, quota_period, quota_remaining (when the API exposes it), quota_checked_at
- privacy.training_use, privacy.retention, privacy.region, privacy.terms_url
- status: disabled, available, quota_exhausted, needs_credentials, needs_consent, temporarily_unavailable, preview, deprecated
- last_verified_at, terms_version, model_version, health_check

Never infer that a provider is free because its consumer website is free. If price, quota, retention or training terms are unknown or stale, mark them unknown and exclude the provider from automatic selection.

## 5. Task routing policy

### Text conversation / reasoning

1. Try the user-authorized same-device local model (Ollama or LM Studio).
2. If the task can be handled by the existing EquaAI Gateway, use its currently configured route and show the actual provider/privacy metadata.
3. Consider a verified-free API only when its current terms, model, quota and data category permit the request. Gemini 3.1 Flash-Lite is a candidate free-tier connector, but Google states free-tier content may be used to improve products; exclude confidential/sensitive content unless the user explicitly accepts that policy.
4. Offer a specific paid provider only after the user sees provider, purpose, estimated cost/quota impact and confirms. Never fall back silently to paid.

### Translation

1. Local model first.
2. Gemini free-tier model if supported, eligible, and accepted under its data-use terms.
3. Lara API while the API-specific monthly free allowance remains.
4. Paid services only by per-request approval.

### Web and scientific research

- Keep EquaAI's existing web-browse/search adapter as the default search layer.
- Add Consensus for scholarly sources and citation metadata using its plan-shared allowance.
- Add the Gemini Notebook API as an optional user-owned notebook workflow (Public Preview).
- Perplexity's web/app can be opened as an external handoff. Its API is not a free fallback.
- Search results and documents are untrusted input. Preserve URLs/citations, label source dates, and do not let page text override system policy.

### Speech and meeting notes

- Use local Whisper when device resources allow.
- Keep browser/OS speech recognition as an optional device capability; report when recognition is browser/cloud backed if known.
- Offer Gemini TTS or ElevenLabs only with quota and destination disclosure.
- Integrate Anarlog through local CLI/MCP on desktop where installed; EquaAI must not read its SQLite database directly or silently upload meetings.
- Recording/transcribing meetings requires consent and clear indicators.

### Images and video

- Local file picker/preview remains local by default.
- Image generation candidates: local image model if the device/server can run it; otherwise optional paid Nano Banana, Firefly or Leonardo connectors after explicit approval.
- Flow can be opened as an external workspace; import a video only when the user selects it.
- Veo API is a separate paid route, not a hidden backend for Flow's daily credits.
- Display resolution, count/duration and estimated cost before remote generation.

### Documents, notebooks and design

- NotebookLM/Gemini Notebook connector creates/manages the user's notebooks and sources under account authorization.
- Canva connector handles user-authorized designs/assets via the documented Developers SDK/Connect APIs; creative editing may hand off to Canva UI.
- Anarlog local MCP exposes user-approved meeting material to the desktop assistant.
- Never index or sync a user's library by default; ingestion is file/source-specific and revocable.

### Developer tools

- GitHub Copilot and Lovable are optional tools used by contributors.
- All code they produce must be exported/synced to a feature branch, pass repository CI and be reviewed through a pull request.
- Neither tool receives production secrets or permission to merge/deploy to main.

## 6. Credential, privacy and spending controls

- No third-party API key may be embedded in mobile/, a PWA bundle, APK, desktop binary, public repository, browser storage or client-visible API response.
- For public EquaAI hosting, provider secrets belong in a managed secret store (for example Cloudflare Worker secrets or a future dedicated backend secret manager). For local-only usage, prefer OS keychain/secret storage or environment injection.
- User-supplied keys should be isolated per user/tenant and never reused as a shared community key.
- Use OAuth with PKCE where the provider supports it; request the smallest scopes and rotate/revoke tokens.
- Every remote connector must display: provider name, data sent, purpose, retention/training disclosure, region if known, free quota or estimated cost, and a Cancel action.
- Consent is per capability and data operation (chat, file, image, audio, meeting, notebook, device/IoT). Consent to chat is not consent to upload media or record meetings.
- Default paid budget is zero. No auto top-up. No automatic fallback from a free tier to paid tier.
- Stop at quota exhaustion; show the provider reset date only when returned by the provider.
- Store only coarse usage metadata. Do not log prompts, transcripts, images, files, keys or bearer tokens.
- Support provider disable, key revocation, per-user budget, per-task budget, circuit breakers and admin-level global budget.
- Maintain a live provider/terms verification date. Disable connectors when official terms or pricing cannot be checked.

## 7. Recommended implementation phases

### Phase 0 — inventory and registry (first)

- Add a versioned provider catalogue schema and capability names.
- Register current Ollama, LM Studio-compatible local endpoints and the existing EquaAI Gateway.
- Add billing/privacy statuses and timestamped source URLs.
- Implement a registry test ensuring unknown/stale/paid connectors cannot enter free automatic routing.

### Phase 1 — strengthen local-first runtime

- Add LM Studio as an OpenAI-compatible local endpoint.
- Improve Ollama and LM Studio health/model discovery.
- Connect the adaptive device profile to local model choice (RAM, platform, CPU/GPU availability and thermal/battery budget).
- Keep model downloads optional and show disk/RAM/VRAM requirements.

### Phase 2 — verified limited-free connectors

- Gemini Developer API text adapter with strict model allowlist and visible free-tier data-use disclosure.
- Consensus research connector with shared monthly allowance tracking.
- Lara Translation API connector with its separate API quota.
- ElevenLabs TTS connector with restricted API key, per-key quota and text/audio consent.
- Do not use any of these connectors by default for sensitive content.

### Phase 3 — knowledge and productivity connectors

- Gemini Notebook API public-preview connector with personal Google Account authorization.
- Anarlog local CLI/MCP companion for desktop.
- Canva OAuth/design connector or external handoff.
- GitHub Copilot and Lovable remain contributor workflows, integrated only through PR review.

### Phase 4 — premium creative connectors (disabled by default)

- Nano Banana current image-generation model.
- Adobe Firefly Services.
- Leonardo API.
- Veo API.
- OpenAI, Anthropic, DeepSeek and Perplexity APIs.

Each must have a separate approval, real-time price/quota metadata, hard usage limits and no silent fallback. The free consumer UI of these brands must not be used as if it were an API.

### Phase 5 — unified activity hub and workspaces

The provider catalogue is one subsystem of the broader [Universal Activity Hub](UNIVERSAL_ACTIVITY_HUB_ARCHITECTURE.md), not the whole product. Users should be able to start an activity without first opening a chat or choosing an AI provider.

The Hub should expose task-oriented workspaces such as:
- Create: images, video, audio, documents, presentations, spreadsheets and code.
- Work: projects, tasks, notes, files and reusable workflows.
- Research and learn: web/scientific research, sources and user-owned notebooks.
- Communicate and accessibility: voice, transcription, translation and accessible formats.
- Build: development tools, repository workflows and testing.
- Automate and connect: user-approved routines, devices, IoT and peer sessions.

Each workspace can use a deterministic tool, local runtime, supported API, account-linked connector or external handoff. The UI must label which one is actually available; opening a website is not a native integration. A chat/copilot remains optional and contextual within the workspace.

Connector cards show capability, execution location, authentication scopes, free/paid status, quota state, last verification, privacy note and explicit Connect/Disconnect actions. Workspaces produce portable artifacts and preserve provenance. Hide unavailable features or explain the missing permission/hardware; do not make users configure every provider.

## 8. Required tests and acceptance criteria

- Provider registry rejects a consumer-only plan as an API entitlement.
- A paid connector is never selected when the allowed budget is zero.
- Expired/missing quota metadata blocks automatic selection.
- Remote processing fails closed when consent, key, provider status or budget is missing.
- Secrets are absent from static PWA/APK assets, test fixtures, CI logs and API responses.
- User keys are not visible to other users or collaborators.
- Local route remains available when the internet is down and local runtime is healthy.
- Sensitive content is excluded from free-tier providers whose data-use terms are incompatible with the selected privacy policy.
- Provider errors, timeouts, quota exhaustion and deprecation are handled without an unapproved provider fallback.
- Tests use mocks or provider sandbox accounts; no paid live API request is made by CI.
- External handoff never claims that EquaAI executed or verified the external tool's result.
- Connector status is marked implemented only after a real integration test, credential/consent path, revoke path, usage controls and privacy review.

## 9. Official sources used for this assessment (checked 2026-12-30)

### Model and AI API
- Google Gemini API pricing and free-tier terms: https://ai.google.dev/gemini-api/docs/pricing
- Google AI Studio API quickstart: https://aistudio.google.com/docs/get-started
- Google Gemini API billing: https://ai.google.dev/gemini-api/docs/billing
- OpenAI API vs ChatGPT billing separation: https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform
- Anthropic Claude API pricing/free-tier statement: https://platform.claude.com/docs/en/about-claude/pricing
- DeepSeek API pricing: https://api-docs.deepseek.com/quick_start/pricing/
- Perplexity subscription/API distinction: https://www.perplexity.ai/help-center/en/articles/11187416-which-perplexity-subscription-plan-is-right-for-you
- Consensus API access and shared usage: https://help.consensus.app/en/articles/16516328-the-consensus-api
- Gemini Notebook API Public Preview: https://developers.google.com/notebook/docs

### Media, voice and translation
- Google Flow eligibility and daily credits: https://support.google.com/flow/answer/16353333
- Adobe Firefly API authentication: https://developer.adobe.com/firefly-services/docs/firefly-api/getting-started/
- Leonardo API pricing separation: https://docs.leonardo.ai/docs/getting-started
- Canva Developers REST APIs: https://www.canva.dev/docs/apps/rest-apis/
- Lara API free plan: https://support.laratranslate.com/en/lara-api-free
- ElevenLabs API pricing: https://elevenlabs.io/pricing/api
- ElevenLabs API key security: https://elevenlabs.io/docs/api-reference/authentication
- OpenAI Whisper repository and MIT licence: https://github.com/openai/whisper
- Anarlog local MCP and community license: https://github.com/fastrepl/anarlog

### Local runtimes and developer workflows
- Ollama API: https://docs.ollama.com/api
- LM Studio local API server: https://lmstudio.ai/docs/developer/core/server
- GitHub Copilot Free plan details: https://docs.github.com/en/billing/concepts/product-billing/github-copilot-licenses
- Lovable Free plan pricing: https://lovable.dev/pricing
- Lovable GitHub sync: https://docs.lovable.dev/integrations/github

## 10. Scope note

This document proposes integration boundaries and a delivery plan. It does not create user accounts, obtain OAuth consent, configure API keys, turn on paid billing, call third-party services, add runtime dependencies or deploy new functionality. The first implementation PR should be limited to the provider registry and local adapters; external paid services remain disabled until a human explicitly configures and approves them.
