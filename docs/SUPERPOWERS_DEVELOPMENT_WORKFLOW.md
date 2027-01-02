# Superpowers in the EquaAI development workflow

## Purpose

EquaAI uses the official [obra/superpowers](https://github.com/obra/superpowers) coding-agent plugin to make development more disciplined and reduce avoidable implementation/debugging cycles. Its workflows cover feature discovery, implementation planning, test-driven development, systematic debugging, parallel work, code review, and branch completion.

This is a **developer-tool integration**, not an AI model or a runtime dependency of EquaAI.

## What is integrated

- `.agents/plugins/marketplace.json` exposes the official upstream Superpowers plugin through the repository's **EquaAI Developer Tools** marketplace.
- `.codex/config.toml` enables the plugin for this repository when used by a supported, trusted Codex environment.
- `AGENTS.md` provides the EquaAI-specific rules that the coding agent must preserve: branch/PR workflow, approval boundaries, privacy, free-first/local-first behavior, platform-aware testing, accessibility, and exact numerical correctness.

The plugin is fetched from the upstream GitHub repository at the `main` ref. Refresh the marketplace/plugin to receive upstream improvements.

## Install or activate it

### Codex desktop app

1. Open the EquaAI repository as a trusted project.
2. Open the Plugins directory and select the repository marketplace **EquaAI Developer Tools**.
3. Find **Superpowers** and install/enable it.
4. Start a new coding session in the repository.

### Codex CLI

1. Open the repository in Codex CLI.
2. Use `/plugins` to open the plugin interface.
3. Select the **EquaAI Developer Tools** marketplace and install **Superpowers**.
4. Start a fresh session so the plugin bootstrap is loaded.

The project configuration enables the plugin, but each developer environment may still require the one-time installation/authentication step provided by its host.

## How to use it efficiently

- **Feature work:** brainstorm and agree the intended behavior, then create a short implementation plan.
- **Bug fixes:** reproduce first and use systematic debugging to identify the root cause.
- **Code changes:** use test-driven development for regressions and behavior changes; keep the patch as small as possible.
- **Parallel work:** delegate independent tests, documentation checks, and code review where parallel agents are available. Do not parallelize edits that depend on the same uncommitted files.
- **Completion:** verify the relevant checks, inspect the final diff, and summarize test evidence and remaining risks.

Use the lightest workflow that fits the risk. Small, unambiguous tasks should stay small; larger or safety-sensitive changes receive the full design, test, review, and verification loop.

## What it does not do

- It does not become part of the PWA, APK, Windows client, backend, or Gateway.
- It does not increase EquaAI's application download size or add a production JavaScript/Python dependency.
- It does not make the local Qwen model calculate or respond faster at runtime. It is intended to improve the **software development cycle** by finding defects earlier, reducing rework, and making parallel work safer.
- It does not bypass review, user consent, CI, device testing, or the rule that main merges and production deployments require explicit user approval.
- It does not guarantee that every task will be faster; planning and test effort should remain proportional to the change.

## Licensing

Superpowers is a separate upstream project distributed under the MIT licence. It is installed from its official repository rather than copied into EquaAI. Its licence and attribution remain distinct from EquaAI's AGPL-3.0-only application licence.

Upstream: https://github.com/obra/superpowers
