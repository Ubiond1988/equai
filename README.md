# EquaAI

**Open AI for everyone — a free, multilingual and community-driven AI project.**

EquaAI aims to make AI tools accessible across languages, devices and abilities. The project is developed in public, with privacy, user control and community participation as core principles.

## Agreed technical policy

- **Free-first:** local models and verified free-tier services are preferred. Paid calls are never made automatically.
- **Local-first privacy:** requests stay on the user's device/local network whenever possible. Remote processing requires explicit configuration and user awareness.
- **Hybrid infrastructure:** local inference first, optional remote providers, and a future opt-in community compute network.
- **All platforms:** one provider-neutral HTTP API is intended to serve Windows, macOS, Linux, Android, iOS and the Web.

## Current implementation status

- **Windows desktop:** Python/Tkinter starter client with local Ollama and optional development Gateway / OpenAI-compatible remote modes. It is a functional development client, not a packaged release.
- **Mobile:** responsive PWA in `mobile/` with chat, the public Cloudflare demo Gateway, web research/source metadata, optional Italian speech, local commands, an optional avatar, basic Braille preview, haptics, and opt-in browser device-capability tools.
- **P2P:** voluntary WebRTC messaging alpha (protocol v2) with STUN discovery, signed signaling and message packets, manual fingerprint confirmation and replay checks. TURN and real two-device acceptance testing remain outstanding.
- **Media and device capabilities:** images/videos can be previewed locally; the current AI Gateway remains text-only. Browser capability support varies by device and browser.
- **Automated quality:** GitHub Actions checks Python, the mobile modules and web bundle; separate workflows cover Cloudflare Worker tests and live, read-only web smoke checks.

### Gateway components — do not confuse the three prototypes

1. **Cloudflare public demo Gateway:** `cloudflare/` serves the published PWA API through Workers AI at `https://equai-mobile-gateway.ubiond1988.workers.dev`. The current temporary demo does not require a personal token. Cloud processing is explicitly consent-gated in the PWA. It is not a production multi-user service.
2. **FastAPI local-first Gateway:** `backend/` prefers local Ollama and can use a configured remote OpenAI-compatible provider only when its eligibility and per-request consent checks allow it.
3. **Standard-library development Gateway:** `gateway/server.py` is a separate loopback-only development prototype that requires a Gateway token. It must not be exposed directly to the Internet.

These components are not yet one consolidated, production-hardened Gateway contract.

### Not production-complete

Persistent user identity and per-user quotas, distributed abuse protection, managed secret lifecycle, TURN relay, production authentication, native Android/iOS store releases, integrated P2P file transfer, complete Italian Braille transcription, LIS/LIST/Malossi/Lorm translation, community compute and production deployment still require implementation, testing and review.

See [Gateway README](cloudflare/README.md), [FastAPI Gateway README](backend/README.md), [development Gateway README](gateway/README.md), and [Universal Gateway Architecture](docs/UNIVERSAL_AI_GATEWAY.md).

The intended product direction is broader than chat: the [Universal Activity Hub architecture](docs/UNIVERSAL_ACTIVITY_HUB_ARCHITECTURE.md) defines task workspaces, built-in tools, AI/service connectors, optional authentication and cross-platform device adapters. It is an architecture/roadmap, not a claim that every listed activity is already implemented.

## Open the published mobile preview

Canonical preview: https://ubiond1988.github.io/equai/preview/mobile/index.html

The PWA is also available for local development. From the repository root:

```bash
python -m http.server 8000
```

Open `http://localhost:8000/mobile/`. Phone installation and browser APIs vary by browser and operating system.

## Windows desktop

Requirements: Windows 10/11 and Python 3.10+. Start the current starter client:

```powershell
py main.py
```

For local inference, install Ollama and choose a model compatible with your hardware. The existing `models.json` is informational; verify each model's current availability, hardware requirements and licence.

## Accessibility by design

The mobile prototype includes a basic Latin-to-Unicode-Braille preview (not a certified Italian Braille translator), optional haptic feedback and an information architecture for LIS, LIST, Malossi and Lorm. These communication features require co-design and review by the communities concerned. Haptics are optional cues, not substitutes for established communication methods.

## Universal AI Gateway (cloud, free-first)

EquaAI currently includes multiple Gateway components at different maturity levels; they are described above and must not be treated as interchangeable. Community provider keys must remain on a controlled server and must never be embedded in the Windows app, PWA, APK or public repository. The local development Gateway binds only to loopback. The Cloudflare public demo is deliberately temporary and its isolate-local rate limiting is not a production abuse-control system. Free-tier conditions and limits can change; unlimited availability is not guaranteed.

## Models and licences

Open weights do not automatically mean open-source software. Each model, dataset, API and provider retains its own licence and terms. A provider appearing in the catalogue does not imply free access. Free quotas, privacy terms and availability can change; EquaAI must show these limits honestly.

## Founding charter, licence and governance

- [Charter](CHARTER.md)
- [Governance policy](GOVERNANCE.md)
- [Contributor policy](CONTRIBUTOR_POLICY.md)
- [GNU AGPL-3.0-only](LICENSE)
- [Funding transparency policy](FUNDING_TRANSPARENCY.md)
- [Asset custody policy](ASSET_CUSTODY_POLICY.md)
- [Italian legal establishment checklist](LEGAL_FOUNDATION_CHECKLIST.md)
- [Draft statute outline for legal counsel](DRAFT_STATUTE_OUTLINE.md)

The selected governance direction is **mixed**: the community/member assembly decides strategic reserved matters, while independent technical bodies manage day-to-day operations, with ethics/accessibility and financial oversight safeguards. The exact legal form is not yet selected.

**Important legal status:** no entity has yet been incorporated. The repository is currently under an individual GitHub account. These proposed policies do not themselves transfer ownership, create an asset lock, register a trademark, authorize fundraising or confer ETS status. Those steps require professional legal/tax review and formal completion.

**Important licence limitation:** AGPL protects users' freedoms and keeps covered derivatives under copyleft; it does not prohibit selling copies, paid hosting, support or other services. It preserves recipients' licence rights and requires corresponding source in the cases defined by the licence. EquaAI's commitment is that the community source remains available under the same licence and that no one can make the community edition exclusive.

## Development status

EquaAI is an evolving multi-platform prototype. The public PWA and several backend foundations are implemented, but the project is not a production-ready universal AI service or accessibility communicator. A green CI run does not replace real-device, accessibility, privacy or security acceptance tests. Contributions, testing and community review are welcome.

## Development workflow with Superpowers

EquaAI exposes the official [Superpowers coding-agent plugin](https://github.com/obra/superpowers) through the repository's **EquaAI Developer Tools** marketplace. It supports structured feature planning, test-driven development, systematic debugging, parallel work and verification. See [Superpowers development workflow](docs/SUPERPOWERS_DEVELOPMENT_WORKFLOW.md) and the root [AGENTS.md](AGENTS.md) for project-specific rules.

This is developer tooling only: it is not bundled into the PWA, APK, desktop client or Gateway and does not add runtime dependencies or increase application download size. It improves the development process, not EquaAI's runtime inference speed.
