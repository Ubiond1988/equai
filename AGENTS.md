# EquaAI — coding-agent instructions

These instructions apply to automated coding agents and human-assisted development in this repository.

## Development method

Use the official **Superpowers** plugin when the active coding environment supports it. The repository exposes it through `.agents/plugins/marketplace.json`; `.codex/config.toml` enables it for this trusted project.

Do not vendor or manually copy Superpowers' upstream skill files into this repository. The upstream project relies on its plugin bootstrap to make skills active; copied skill files alone are not a working integration. Keep the upstream plugin and EquaAI project instructions separate.

Choose the smallest relevant workflow for the task:

- New product behavior or a substantial design change: use brainstorming, then write a concise implementation plan before editing.
- Bug or regression: use systematic debugging to establish the root cause before changing code.
- Behavior change: use test-driven development where practical — write a failing regression test, make the smallest fix, then verify.
- Multi-step independent work: use parallel agents only when tasks do not depend on each other's uncommitted changes. Keep coordination and review explicit.
- Before completion: use verification-before-completion and review the final diff. Report the exact commands and results; clearly mark checks that were not run.

Keep the process proportional. For a small, well-specified change, do not create an oversized design document or run the entire test matrix after every tiny edit. Run focused tests early, then the relevant broader checks before opening the PR. Prefer parallel execution for independent test suites and review tasks when the environment supports it.

## EquaAI non-negotiable project constraints

1. **Branch and review:** never commit directly to `main`. Work on a focused branch and prepare a pull request.
2. **Approval boundary:** never merge a pull request, publish a release, or deploy to production without the user's explicit approval in the conversation.
3. **Free-first / local-first:** prefer local execution and verified free/open-source options. Never initiate paid API use, remote inference, uploads, or external account actions without the required explicit consent.
4. **Privacy:** never commit API keys, access tokens, credentials, personal data, private conversations, raw sensor data, or private user files. Do not put secrets in logs or test fixtures.
5. **Minimal dependencies:** do not add a runtime dependency merely to simplify development. Keep developer tooling separate from the shipped PWA, APK, desktop client, and Gateway.
6. **Cross-platform honesty:** distinguish browser support, native adapter support, emulation, CI checks, and real-device acceptance. A green CI run does not prove that a feature works on the POCO X6 Pro or on every supported platform.
7. **Accessibility:** preserve keyboard operation, semantic markup, readable contrast, large mobile touch targets, and accessible names. Treat accessibility regressions as functional regressions.
8. **Numerical correctness:** exact integer arithmetic must use deterministic, tested arithmetic code (for example BigInt where appropriate), not an LLM's free-form calculation. Add boundary, sign, zero, large-value, and malformed-input tests for arithmetic changes.
9. **Claims and completion:** do not claim a test, device check, review, deployment, or performance improvement unless it was actually observed. Separate measured results from estimates.

## Standard implementation loop

1. State the problem, acceptance criteria, platform scope, and constraints in a short task note.
2. Inspect the existing implementation and tests before editing.
3. Reproduce the defect or add a failing regression test.
4. Implement the smallest focused change; avoid unrelated refactors.
5. Run the closest targeted tests first.
6. Run the broader relevant suites and build checks before opening the PR. Use existing package scripts and CI workflows where appropriate.
7. Inspect the complete diff for correctness, security, accessibility, licensing, accidental generated files, and unrelated changes.
8. Open a PR with a summary, rationale, test evidence, known limitations, and any required real-device steps.
9. Stop before merge or production deployment until the user explicitly approves.

## Repository test entry points

Use the scripts that exist in the current `package.json`; common mobile checks include:

- `npm run test:mobile`
- `npm run test:core`
- `npm run test:p2p`
- `npm run test:native`

For Python/backend changes, inspect the current backend test configuration and run the relevant pytest suite. Do not assume every script or tool is installed in every environment.

## Superpowers source and licensing

The Superpowers developer plugin is maintained separately at https://github.com/obra/superpowers and is distributed under its own MIT licence. EquaAI's application licence does not replace or relicense that upstream plugin. Installing it affects the coding-agent environment only; it is not an EquaAI runtime feature.
