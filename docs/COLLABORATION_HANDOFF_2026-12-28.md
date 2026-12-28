# EquaAI — Collaboration and Branch Isolation

**Snapshot:** 28 December 2026  
**Stable integration branch:** `main`  
**Read-only handoff snapshot:** `collab/handoff-baseline-2026-12-28`  
**Primary continuation branch:** `work/primary-neuron-efficiency`

## Non-negotiable rules

1. Never commit directly to `main`.
2. Never let two people work on the same branch. One branch has one owner.
3. Treat the handoff branch as a fixed starting snapshot; do not push work to it.
4. Every workstream gets its own branch and its own pull request targeting `main`.
5. Do not change files owned by another active workstream without coordinating first.
6. Merge only after required GitHub Actions checks pass and the change has been reviewed.
7. Do not merge a PR merely because its code builds: check the relevant live smoke test when the change affects deployed behavior.
8. Keep API keys, tokens, private URLs and user data out of commits, test fixtures and logs.

## Branch naming

Use one unique branch per collaborator and task:

- Primary owner: `work/primary-neuron-efficiency`
- Collaborator: `collab/<github-handle>/<workstream>`
- Follow-up task by same collaborator: create another branch, e.g. `collab/<github-handle>/search-citations`

Examples:
- `collab/alice/web-reader-tests`
- `collab/bob/mobile-accessibility`
- `collab/charlie/tester-docs`

Do not use a generic shared branch such as `collab/mobile` for several people. Each contributor should create their own branch from the latest `main` (or from the handoff snapshot when explicitly told to use this exact baseline), then work only there.

## Workstream boundaries

| Owner / workstream | Main scope | Avoid touching without coordination |
|---|---|---|
| Primary — inference efficiency | `cloudflare/worker.js`, inference budget/usage UI in `mobile/app.js` | `cloudflare/web-browse.js`, mobile layout and release docs |
| Web research | `cloudflare/web-browse.js`, `cloudflare/tests/web-browse.test.mjs`, search-related tests | inference budget logic in `cloudflare/worker.js` |
| Mobile accessibility and QA | `mobile/styles.css`, `mobile/index.html`, `mobile/doctor.js`, device test evidence | chat request construction in `mobile/app.js` |
| Documentation and release QA | `docs/**`, `tester-kit/**`, root Markdown documentation | runtime source files |

A file can have only one active owner at a time. If two tasks truly need the same file, split the work, agree on a handoff, or sequence the PRs.

## Required PR description

Every PR should include:
- Problem and user impact.
- Exact files/areas changed.
- Tests run and links to the GitHub Actions runs.
- Manual verification performed (device, browser, endpoint, date).
- Neuron/token comparison when changing inference cost.
- Known limitations and rollback notes.

## Integration sequence

1. Contributor branches from the current baseline.
2. Contributor commits only to their own branch.
3. Contributor opens a PR into `main`.
4. CI and review run on that PR.
5. The integrator checks overlap with all other open PRs.
6. Merge one verified PR at a time.
7. Other contributors update their own branches from the new `main` before continuing.

## Current baseline and live-service caution

This handoff includes the changes from:
- PR #74: bounded web page reader increased to 4 MiB and semantic `main`/`article` extraction; Cloudflare Worker and quality checks passed.
- PR #76: compact mobile prompt, recent-turn context, adaptive output token budgets, smaller research context, and per-response efficiency metadata; Worker tests, quality checks and Android build passed.

These merges are in GitHub `main`. They do **not** by themselves prove that Cloudflare has deployed the new Worker version. Verify the deployed Worker with live smoke tests before claiming production behavior.

## Collaborator workflow checklist

- [ ] Read the project status and this playbook.
- [ ] Confirm the assigned workstream and file ownership.
- [ ] Create a unique personal branch.
- [ ] Check open PRs for overlapping files.
- [ ] Add/update tests with the implementation.
- [ ] Open a PR into `main`.
- [ ] Wait for CI and review before merge.
- [ ] Record the final test and handoff notes.
