# EquaAI — Project Status and Handoff

**Updated:** 28 December 2026  
**Stable branch:** `main`  
**Baseline commit at handoff creation:** `1756a228e604039b3de519469b308b58f07f2ef4`

## Overall estimate

**Estimated implementation progress: 68%.**  
This is a workstream estimate, not a measured percentage from the codebase. EquaAI is still an active prototype: key paths pass automated tests, but deployment verification, real-device QA, multi-provider routing, usage benchmarking and production hardening remain.

## Workstream scorecard

| Workstream | Estimate | Evidence / remaining gap |
|---|---:|---|
| Cloudflare Gateway and chat endpoint | 90% | Live POST returned HTTP 200; verify again after the merged commits are deployed. |
| GPT-OSS-20B chat integration | 85% | Live response identified the configured model; one Workers AI provider is currently configured. |
| Web URL detection and small-page reading | 80% | `example.com` returned `page_read: true`; live verification after deployment still needed. |
| Large-page web reader | 75% | PR #74 merged; 4 MiB bounded read and semantic extraction; retest Wikipedia on deployed Worker. |
| Search and multi-source research | 55% | Search pipeline and provider fallbacks exist; real-world source quality, dates and citations need broader E2E tests. |
| Privacy and safety guard | 75% | Guard and automated tests exist; complete adversarial/security review remains. |
| Neuron efficiency | 70% | PR #76 merged; adaptive output budgets, shorter prompts/history and smaller web context. Real before/after Neuron measurements remain. |
| Mobile PWA and Android | 70% | Android CI build passed on optimization branch; install and usability test on POCO X6 Pro remain. PR #49 Android layout work is still open. |
| Desktop/backend | 75% | Automated backend and desktop/gateway tests have passed; full cross-device integration remains. |
| CI and collaboration workflow | 85% | Worker tests, quality checks and Android build passed for PR #76; branch isolation and collaborator handoff documented here. |

## Merged changes in this baseline

### PR #74 — large-page web reader
- Page-body ceiling raised from 1 MB to 4 MiB, still bounded while streaming.
- Prefer semantic `main` or `article` content when present.
- Keep the text sent to the model capped at 12,000 characters.
- Added tests for pages over 1 MB and pages exceeding the hard 4 MiB limit.
- Cloudflare Worker tests and quality checks passed.

### PR #76 — lower Neuron usage
- Compact mobile system prompt.
- Send only the last 10 chat messages (about five turns) to the model; keep the full transcript locally.
- Adaptive output-token ceilings: 320 short, 448 standard, 512 web, 640 detailed, 768 detailed web.
- A client-requested `max_tokens` can only lower the selected ceiling.
- Research context limited to two pages and 2,400 characters per page.
- Add `equai_efficiency` response metadata and show actual `usage.neurons` plus token counts in the mobile chat metadata.
- No extra AI call is added for intent/budget classification.
- Cloudflare Worker tests, quality checks and Android build passed for the merged PR commit.

## Important distinction: passed tests vs live deployment

The following have been demonstrated before the merge:
- Chat endpoint returned HTTP 200.
- GPT-OSS-20B generated a valid response.
- `example.com` was read successfully and returned `equai_web.page_read: true`.
- Cloudflare logs showed a successful POST event.

The following are **not yet re-proven after the two merges**:
- The production Worker is running the new 4 MiB reader and efficiency logic.
- Actual Neurons per equivalent prompt decreased.
- Wikipedia can now be read by the deployed Worker.
- The mobile app visibly displays the new per-request Neuron and efficiency metadata.

## Next implementation and test checklist

### Priority 1 — verify deployment and measure real cost
- [ ] Confirm Cloudflare deployed the new `main` revision.
- [ ] Repeat one short chat and one detailed chat; save `usage.prompt_tokens`, `usage.completion_tokens`, `usage.neurons` and `equai_efficiency`.
- [ ] Repeat the same prompts used before optimization and compare Neurons fairly.
- [ ] Repeat the `example.com` and Wikipedia page-read tests after deployment.
- [ ] Confirm the mobile UI displays real Neurons and token counts.

### Priority 2 — reduce needless AI calls
- [ ] Add deterministic local replies for simple greetings, thanks and confirmations.
- [ ] Consider a safe local arithmetic parser for elementary calculations (never use `eval`).
- [ ] Ensure local actions do not call the Gateway and do not consume Neurons.
- [ ] Add tests proving these local paths never invoke the network.

### Priority 3 — smarter free-model routing
- [ ] Audit current model catalog, per-model free allocation and availability before enabling any alternative.
- [ ] Add lightweight-model routing only when a model's free allocation and output quality are verified.
- [ ] Keep complex reasoning on the stronger model when needed.
- [ ] Add explicit daily-budget/availability handling and fail closed rather than silently switching to a paid provider.
- [ ] No paid provider or paid quota may be activated automatically.

### Priority 4 — search and research
- [ ] Verify DuckDuckGo/Bing/Google News fallback on real queries.
- [ ] Check publication dates against event dates for current news.
- [ ] Improve extraction for long and dynamically rendered pages without weakening SSRF/redirect protections.
- [ ] Verify sources and citations are visible and grounded in retrieved content.

### Priority 5 — release and real devices
- [ ] Install the latest successful Android CI artifact on POCO X6 Pro and test layout, voice, settings and chat.
- [ ] Review and verify PR #49 before merging the Android UI fix.
- [ ] Test mobile PWA, desktop client and local Ollama path.
- [ ] Harden public-demo abuse controls before a wider public launch; current in-memory rate limiting is not a robust multi-instance production limiter.

## Useful links

- Repository: https://github.com/Ubiond1988/equai
- Main branch: https://github.com/Ubiond1988/equai/tree/main
- PR #49 Android layout: https://github.com/Ubiond1988/equai/pull/49
- PR #74 merged web reader: https://github.com/Ubiond1988/equai/pull/74
- PR #76 merged Neuron efficiency: https://github.com/Ubiond1988/equai/pull/76
- GitHub Actions: https://github.com/Ubiond1988/equai/actions
- Cloudflare Gateway health: https://equai-mobile-gateway.ubiond1988.workers.dev/health
- Cloudflare models endpoint: https://equai-mobile-gateway.ubiond1988.workers.dev/v1/models

## Handoff rule

The project ZIP is a snapshot, not a shared live workspace. Collaborators must create their own branches and PRs. Work is integrated back into `main` only after review and passing checks.
