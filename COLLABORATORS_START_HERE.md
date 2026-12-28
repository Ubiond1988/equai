# EquaAI — Collaborator Start Here

**Snapshot date:** 28 December 2026  
**Baseline:** `main` after merging PR #74 (web reader) and PR #76 (Neuron efficiency).  
**Handoff branch:** `collab/handoff-baseline-2026-12-28`

## Start in 5 steps

1. Download this exact snapshot: [ZIP archive](https://github.com/Ubiond1988/equai/archive/refs/heads/collab/handoff-baseline-2026-12-28.zip).
2. Read [the collaboration workflow](docs/COLLABORATION_HANDOFF_2026-12-28.md) and [the project status](docs/PROJECT_STATUS_2026-12-28.md).
3. Do not commit to `main` or to the handoff branch. Create a unique branch for your own task, for example `collab/YOUR-GITHUB-HANDLE/mobile-accessibility`.
4. Keep your work limited to the assigned workstream and its tests. Check open pull requests before editing shared files.
5. Open a PR into `main`, include test results and a clear file list, and wait for CI/review before merge.

## Active workstreams

- Primary track: `work/primary-neuron-efficiency` — Neuron budgets, usage telemetry and inference efficiency.
- Web research: a collaborator-owned branch, restricted to `cloudflare/web-browse.js` and its tests unless the task is coordinated first.
- Mobile/accessibility QA: a collaborator-owned branch, focused on UI/accessibility files and device testing.
- Documentation/release QA: a collaborator-owned branch, focused on docs, tester-kit and release checklists.

Every collaborator must use a **different branch name and a single owner per branch**. Never share a working branch. Coordinate before touching files already changed by another open PR.

See [docs/COLLABORATION_HANDOFF_2026-12-28.md](docs/COLLABORATION_HANDOFF_2026-12-28.md) for branch rules and handoff details.
