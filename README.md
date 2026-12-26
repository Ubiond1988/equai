# EquaAI

**Open AI for everyone — a free, multilingual and community-driven AI project.**

EquaAI aims to make AI tools accessible across languages, devices and abilities. The project is developed in public, with privacy, user control and community participation as core principles.

## Agreed technical policy

- **Free-first:** local models and verified free-tier services are preferred. Paid calls are never made automatically.
- **Local-first privacy:** requests stay on the user's device/local network whenever possible. Remote processing requires explicit configuration and user awareness.
- **Hybrid infrastructure:** local inference first, optional remote providers, and a future opt-in community compute network.
- **All platforms:** one provider-neutral HTTP API is intended to serve Windows, macOS, Linux, Android, iOS and the Web.

## Current implementation status

- **Windows desktop:** Python/Tkinter starter client in the repository root.
- **Mobile:** responsive PWA prototype in `mobile/` with a basic chat client for a user-configured HTTPS Gateway, explicit cloud consent, session-only conversation history, a limited Braille preview and optional haptic feedback. A Capacitor workflow builds a debug APK; this is not yet a signed store release.
- **Gateway prototype:** FastAPI service in `backend/` with local Ollama routing, an optional OpenAI-compatible remote adapter, basic task classification, health/model endpoints and routing tests.
- **Not implemented yet:** Windows desktop integration with the Gateway, direct local-network Ollama pairing from the mobile client, live provider catalogue/quotas, production user identity and quota management, distributed compute nodes, and production deployment.

See [Gateway README](backend/README.md) and [Universal Gateway Architecture](docs/UNIVERSAL_AI_GATEWAY.md).

## Run the mobile prototype

From the repository root:

```bash
python -m http.server 8000
```

Open `http://localhost:8000/mobile/`. For phone installation, deploy to HTTPS and use the browser's install/add-to-home-screen command. Support varies by browser.

## Windows desktop

Requirements: Windows 10/11 and Python 3.10+. Start the current starter client:

```powershell
py main.py
```

For local inference, install Ollama and choose a model compatible with your hardware. The existing `models.json` is informational; verify each model's current availability, hardware requirements and licence.

## Accessibility by design

The mobile prototype includes a basic Latin-to-Unicode-Braille preview (not a certified Italian Braille translator), optional haptic feedback and an information architecture for LIS, LIST, Malossi and Lorm. These communication features require co-design and review by the communities concerned. Haptics are optional cues, not substitutes for established communication methods.

## Universal AI Gateway (cloud, free-first)

The project now includes the architecture and a **local development prototype** for an automatic, community-key gateway:
- [Gateway architecture and privacy/security rules](UNIVERSAL_AI_GATEWAY_ARCHITECTURE.md)
- [Local gateway setup](gateway/README.md)
- [Gateway server prototype](gateway/server.py)

Community provider keys must remain on a controlled server and must never be embedded in the Windows app, PWA, APK or public repository. The current prototype binds only to loopback, supports OpenAI-compatible endpoints and routes only to administrator-configured models marked free. It is not yet a public multi-user service: authentication identities, persistent per-user quotas, distributed abuse protection, secret management and production deployment still need implementation and security review. Free-tier conditions and limits can change; unlimited availability is not guaranteed.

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

EquaAI is an early prototype, not a production-ready universal AI service or accessibility communicator. Contributions, testing and community review are welcome.
