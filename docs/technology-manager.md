# EquaAI Technology Manager

**Status:** architecture proposal and curated starter catalog; no automatic installer is enabled.

## Goals

Discover and manage useful free/open technologies without locking EquaAI to one provider. Heavy components (model weights, speech engines, OCR language packs and browser runtimes) are optional downloads, never bundled into the base mobile app.

## Installation profiles

- **Essential:** small app/runtime dependencies required for basic operation.
- **Advanced:** optional OCR, speech, browser and specialist tools.
- **Offline:** local model runtimes, model weights, speech recognition/synthesis and language packs.
- **Cloud:** server-side components such as search metasearch and orchestration.

These profiles are product groupings, not permission to install. Every installation requires user approval.

## Catalog contract

The machine-readable starter catalog is [technology-catalog.json](technology-catalog.json). Each entry records its upstream, purpose, candidate license, platforms, profile and operational caveats.

All entries currently have status `candidate`. Before promotion to `verified`, the maintainers must record:

1. Exact upstream release and immutable version/commit.
2. License of code, model weights, voice assets, language data and datasets separately.
3. Supported platforms and reproducible install/test steps.
4. Minimum and recommended RAM, storage, CPU/GPU and network requirements.
5. Security advisories, maintenance activity and known limitations.
6. Hash/signature and provenance for every downloaded artifact.
7. Upgrade, rollback and complete uninstall behavior.

## Safety requirements

- Never execute arbitrary scripts or binaries discovered through web search.
- Use an allowlisted catalog and pinned artifacts; verify signatures/hashes before installation.
- Keep modules isolated with least-privilege permissions and resource limits.
- Keep provider API keys server-side; never package secrets in Android, PWA or Windows clients.
- Paid APIs and metered services stay disabled until the user explicitly authorizes them; enforce server-side budgets.
- Make telemetry opt-in and redact prompts, credentials and personal data.
- Support revocation, uninstall, rollback and a visible audit log.
- Model downloads are separate from runtime installation; show size, license, hardware fit and expected performance first.

## Proposed lifecycle

`discovered → reviewed → candidate → verified → installable → installed → update-available`

A security or licensing issue can move an entry to `quarantined` or `deprecated`. The client must not promote a candidate automatically.

## Initial priorities

1. Stabilize the mobile/PWA chat and gateway connection.
2. Validate local Ollama connectivity from the Windows PC, without exposing its port publicly.
3. Benchmark small quantized models against the user's actual hardware.
4. Add offline speech recognition and OCR as optional modules.
5. Add cloud search/browser automation only behind server-side isolation and explicit tool permissions.

## Open issues

- A phone's `127.0.0.1` address refers to the phone itself, not the Windows PC. Use the PC's reachable LAN address only on a trusted network, or a properly authenticated HTTPS tunnel; do not expose the prototype gateway directly to the public Internet.
- Browser speech APIs vary by Android browser and installed voice packages.
- Three.js currently loads from a CDN, so the 3D avatar may not load offline. The rest of the interface should remain usable.
- Accessibility demonstrations (Braille, LIS, Malossi and Lorm) must not be presented as certified translation until reviewed with qualified users and specialists.
