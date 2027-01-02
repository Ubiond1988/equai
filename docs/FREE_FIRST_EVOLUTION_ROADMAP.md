# EquaAI Free-First Evolution Roadmap

## Mission

Build a capable, multilingual, accessible AI platform that remains free-first, local-first, privacy-preserving and open to community participation. "Best in the world" is an ambition, not a claim: progress must be demonstrated through reproducible evaluations, reliability, accessibility and real user outcomes.

## Non-negotiable principles

- Prefer free and open-source components; verify each project's licence and maintenance status before adoption.
- Never describe a model with open weights as automatically open source.
- Never assume a hosted API's free tier is permanent, unlimited, private or suitable for production.
- No paid API calls by default. Remote inference is explicitly opt-in and clearly disclosed.
- Keep provider credentials server-side; never ship secrets in PWA, APK, desktop clients or repository.
- Local inference first. Remote providers are optional fallbacks only when configured and consented to.
- No autonomous merge, release, deployment, permission escalation, secret access or changes to `main`.
- Every proposed self-improvement must be reviewable, tested, reversible and approved by a human.

## Current baseline

The repository already has a FastAPI gateway prototype with Ollama local routing and an optional OpenAI-compatible remote adapter, plus desktop and mobile prototypes. This roadmap extends that architecture; it does not imply that all planned components are already implemented.

## Target architecture

### 1. Provider and capability registry

Create a provider-neutral registry. Each adapter declares:
- provider and model identifiers;
- local / remote execution and supported tasks;
- licence and model-card links where applicable;
- cost classification: local-no-API-fee, verified-free-tier, paid, or unknown;
- quota/rate limits and last verification date for hosted services;
- data handling, retention and region disclosures when known;
- context window, modalities, hardware requirements and availability;
- health-check and timeout behavior.

Unknown or stale commercial terms must be displayed as unknown and disabled for automatic routing. The registry must not promise unlimited free access.

### 2. Local-first inference adapters

Keep Ollama as the initial local adapter. Evaluate additional adapters such as llama.cpp and compatible local runtimes behind the same interface. Do not bundle large model weights in the base app; let users download optional models and show disk/RAM requirements and licences before use.

### 3. Routing and user control

Route by task, measured quality, latency, device capability and user policy. Default to local. Remote providers are used only when the user explicitly enables them and the selected provider is eligible under the current policy. Show which provider handled each request and why. Never silently send private content to a remote provider.

### 4. Evaluation and quality gates

Build a repeatable evaluation suite covering:
- correctness and groundedness;
- multilingual quality;
- tool-use and coding tasks;
- latency, memory and device compatibility;
- accessibility and usability;
- refusal behavior, prompt injection and data isolation;
- regressions against a versioned baseline.

Record test data, model/version, configuration and results. Do not optimize only for benchmark scores; include real task completion and failure analysis.

### 5. EquaAI Evolution Engine

Implement in stages:
1. **Observe:** collect opt-in, privacy-minimized diagnostics and evaluation failures. No conversation content by default.
2. **Diagnose:** group reproducible failures and identify likely causes.
3. **Propose:** generate a patch, rationale, risk assessment and test plan.
4. **Sandbox:** run changes in an isolated branch/container with restricted network and no production secrets.
5. **Verify:** run unit, integration, security, accessibility and regression tests; compare against the baseline.
6. **Submit:** open a draft pull request with evidence, logs and rollback notes.
7. **Approve:** a human reviews and explicitly merges. Deployment remains a separate approved action.

The engine may improve orchestration, prompts, adapters, tests and application code. It must not claim to rewrite model weights or become more intelligent merely by changing its own code. Model fine-tuning, if later explored, requires a separately approved dataset, consent, licence review, safety evaluation and reproducible training pipeline.

### 6. Security boundaries

- Separate user data, credentials, provider secrets and evaluation fixtures.
- Use least-privilege tokens and short-lived credentials.
- No secrets in prompts, logs, PRs or model context.
- Validate file paths and patch size; restrict writable paths.
- Rate-limit all externally reachable actions.
- Require authentication, quotas, abuse controls, audit logs, TLS and security review before public multi-user operation.
- Fail closed when configuration, authorization or verification is missing.

### 7. Accessibility and device reach

Keep the base experience lightweight for Android phones and modest PCs. Support keyboard navigation, screen readers, scalable text, high contrast, clear language and optional assistive features. Community-developed communication features require co-design and review by the people who use them.

## Free-first technology evaluation queue

These are candidates to evaluate, not automatic dependencies or endorsements:
- Local model serving: Ollama (already present), llama.cpp.
- Model discovery and metadata: official model cards and licence sources; maintain a curated registry rather than blindly importing catalogues.
- Evaluation: pytest (existing backend tests), plus a separately reviewed prompt/evaluation harness if it adds measurable value.
- Observability: local, opt-in metrics with redaction; avoid mandatory third-party telemetry.
- Packaging and CI: existing GitHub Actions; keep builds reproducible and free-tier usage within published limits.
- Retrieval/search: prefer local indexing first; optional public search adapters must disclose the destination and terms.

Before adding any dependency, record its licence, maintenance activity, platform support, resource cost, security posture and whether it is genuinely free for the intended use.

## Delivery phases

- **Phase 0 — Baseline and inventory:** map existing modules, tests, licences, secrets and deployment boundaries.
- **Phase 1 — Provider registry:** normalize local/remote capabilities and honest cost/privacy metadata.
- **Phase 2 — Evaluation lab:** create reproducible quality, safety, performance and accessibility baselines.
- **Phase 3 — Evolution Engine MVP:** failure reports, patch proposals, sandbox tests and draft PRs only.
- **Phase 4 — Optional learning workflows:** opt-in feedback curation and carefully governed fine-tuning experiments.
- **Phase 5 — Community ecosystem:** documented adapter SDK, contribution review, compatibility tests and transparent governance.

## Definition of done

A feature is not complete because it compiles. It must have tests, documented limitations, licence review, security/privacy review where relevant, accessibility checks, measured resource requirements and a rollback path. No feature is enabled by default if it introduces paid usage or remote data transfer.

## Immediate next implementation tasks

1. Inventory current gateway/provider code and existing tests.
2. Define provider metadata schema and registry tests.
3. Add a local-only evaluation command and baseline report.
4. Add an evolution proposal format (problem, evidence, patch, tests, risk, rollback).
5. Connect proposal generation to the existing draft-PR workflow without granting merge or deployment capability.


## Implementation status — 2027-01-01

The first Evolution Engine MVP is being added on an isolated branch; it is not yet a production self-improving agent.

- A versioned synthetic 12-case baseline covers correctness, privacy/consent, hardware limits, honesty about browsing, prompt-injection canaries, multilingual output and accessibility.
- An offline validator is the default and is part of CI. It invokes no model and makes no network request.
- An optional local evaluator requires two explicit CLI flags and accepts only loopback OpenAI-compatible endpoints. Requests are sequential and bounded; no Cloudflare or hosted provider is used.
- Reports contain case IDs, pass/fail rules, category scores and latency only. Raw prompts and completions are not saved.
- Human-reviewed feedback can be curated only after explicit user opt-in and stores controlled labels/tags rather than conversation content.
- Failed cases can generate a bounded remediation proposal with candidate files, tests, risk and rollback notes. The proposal does not write code, open a PR, merge or deploy.

The MVP is a **quality-learning loop**, not model-weight learning. It improves EquaAI's regression knowledge and the quality of future engineering proposals. Any later code-generation sandbox or fine-tuning pipeline must remain separately permissioned, isolated, auditable and human-approved.
