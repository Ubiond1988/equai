# EquaAI

**Open AI for everyone — a free, multilingual and community-driven AI project.**

EquaAI aims to make AI tools accessible across languages, devices and abilities. The project is being developed in public, with privacy, user control and community participation as core principles.

## Platforms

- **Windows desktop:** Python/Tkinter starter client in the repository root.
- **Mobile:** responsive Progressive Web App (PWA) prototype in `mobile/`. It can be tested in a modern mobile browser and, where supported, installed on the home screen. It is not yet a native App Store / Play Store application.
- **Future:** native Android and iOS clients, assistive-device integrations and opt-in distributed computing, subject to security and community review.

## Accessibility by design

The mobile prototype starts work on:
- Basic Latin-to-Unicode-Braille preview (educational prototype, not a certified Italian Braille translator).
- User-triggered haptic feedback where the browser and device support it.
- Information architecture for LIS (Italian Sign Language), LIST (tactile LIS), Malossi and Lorm.
- Large text, high contrast, keyboard support, semantic controls and reduced-motion preferences.

**Important:** LIS is a full natural language, not a word-for-word gesture encoding. EquaAI will not claim automatic LIS interpretation or generate authoritative sign translations without Deaf-community leadership and qualified review. LIST, Malossi and Lorm are distinct communication approaches; tactile mappings must be co-designed and validated with deafblind people and their organizations. Haptic patterns are optional cues, not substitutes for established communication methods.

## Run the mobile prototype

Serve the repository over HTTPS (or localhost for development), then open `mobile/` in a browser. For example, from the repository root:

```bash
python -m http.server 8000
```

Open `http://localhost:8000/mobile/` on the same computer. For installation on a phone, deploy the folder to an HTTPS host and use the browser's install/add-to-home-screen command. Service-worker and install support vary by browser.

## Windows desktop

Requirements: Windows 10/11 and Python 3.10+. Start the desktop app with:

```powershell
py main.py
```

For local inference, install Ollama and download a model compatible with your hardware. Large models in the catalogue may need hosted inference or powerful multi-GPU systems. Remote providers may charge fees and apply their own terms.

## Universal AI Gateway (cloud, free-first)

The project now includes the architecture and a **local development prototype** for an automatic, community-key gateway:
- [Gateway architecture and privacy/security rules](UNIVERSAL_AI_GATEWAY_ARCHITECTURE.md)
- [Local gateway setup](gateway/README.md)
- [Gateway server prototype](gateway/server.py)

Community provider keys must remain on a controlled server and must never be embedded in the Windows app, PWA, APK or public repository. The current prototype binds only to loopback, supports OpenAI-compatible endpoints and routes only to administrator-configured models marked free. It is not yet a public multi-user service: authentication identities, persistent per-user quotas, distributed abuse protection, secret management and production deployment still need implementation and security review. Free-tier conditions and limits can change; unlimited availability is not guaranteed.

## Models and licences

The desktop model catalogue is informational. Open weights do not automatically mean open-source software, and model licences are separate from EquaAI's source licence. Check each model's current terms, provider ID and hardware requirements before use.

## Development status

This is an early prototype, not a production-ready accessibility communicator or universal AI service. See:
- [Roadmap](ROADMAP.md)
- [Accessibility architecture](ACCESSIBILITY_ARCHITECTURE.md)
- [Accessibility test plan](ACCESSIBILITY_TEST_PLAN.md)
- [Community accessibility principles](COMMUNITY_ACCESSIBILITY.md)
- [Contributing](CONTRIBUTING.md)

## Founding charter

EquaAI's foundational community rules are published in the [EquaAI Charter](CHARTER.md): everyone may contribute creatively, technically or voluntarily with funds; pseudonymous participation is welcome; and the community version and its improvements must not be appropriated or made exclusive. The charter also explains the legal and licensing steps still required to make these commitments enforceable.

## Principles

1. Open participation and transparent development.
2. Privacy, security and user control.
3. Explicit, revocable consent for any resource sharing.
4. Accessibility work led and tested by the people who use it.
5. No claims of unlimited free compute, guaranteed income or automatic equal wealth distribution.


## Licence and governance

- Software: [GNU AGPL-3.0-only](LICENSE). Network operators who modify covered software must provide users the corresponding source as required by the licence.
- Community decision-making: [Governance Policy](GOVERNANCE.md).
- Contributions and copyright: [Contributor Policy](CONTRIBUTOR_POLICY.md).
- Name and logo: [Brand policy](TRADEMARK_POLICY.md).

**Important limitation:** AGPL protects users' freedoms and keeps covered derivatives under copyleft; it does not prohibit selling copies, paid hosting, support or other services. It prevents recipients from taking away the licence rights or withholding corresponding source when the licence requires it. No open-source licence can guarantee that nobody will charge for a service. EquaAI's commitment is that the community source remains available under the same licence and that no one can make the community edition exclusive.

The repository is currently hosted under an individual GitHub account. The governance policy is interim until an independent legal steward can hold the official repository, domain and brand with multi-person controls. The documents are not a substitute for legal review.
