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
- **Mobile:** responsive PWA prototype in `mobile/`; not yet a full AI chat client or native store application.
- **Gateway prototype:** FastAPI service in `backend/` with local Ollama routing, an optional OpenAI-compatible remote adapter, basic task classification, health/model endpoints and routing tests.
- **Not implemented yet:** desktop/PWA integration with the gateway, live provider catalogue/quotas, native mobile apps, distributed compute nodes, authentication and production deployment.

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

## Models and licences

Open weights do not automatically mean open-source software. Each model, dataset, API and provider retains its own licence and terms. A provider appearing in the catalogue does not imply free access. Free quotas, privacy terms and availability can change; EquaAI must show these limits honestly.

## Founding charter, licence and governance

- [Charter](CHARTER.md)
- [Governance policy](GOVERNANCE.md)
- [Contributor policy](CONTRIBUTOR_POLICY.md)
- [GNU AGPL-3.0-only](LICENSE)

AGPL preserves recipients' licence rights and imposes source obligations in the cases defined by the licence; it does not prohibit selling copies or optional services. The repository is currently under an individual GitHub account. Independent legal stewardship, asset custody and multi-person controls remain future legal/organizational steps.

## Development status

EquaAI is an early prototype, not a production-ready universal AI service or accessibility communicator. Contributions, testing and community review are welcome.
