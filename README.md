# EquaAI

**Open AI for everyone — a free, multilingual and community-driven AI project.**

EquaAI aims to make AI tools accessible across languages, devices and abilities. The project is being developed in public, with privacy, user control and community participation as core principles.

## Platforms
- **Windows desktop:** Python/Tkinter starter client in the repository root.
- **Mobile:** responsive Progressive Web App (PWA) prototype in mobile/. It can be tested in a modern mobile browser and, where supported, installed on the home screen. It is not yet a native App Store / Play Store application.
- **Future:** native Android and iOS clients, assistive-device integrations and opt-in distributed computing, subject to security and community review.

## Accessibility by design
- Basic Latin-to-Unicode-Braille preview (educational prototype, not a certified Italian Braille translator).
- User-triggered haptic feedback where browser/device support it.
- Information architecture for LIS, LIST, Malossi and Lorm.
- Large text, high contrast, keyboard support, semantic controls and reduced-motion preferences.

**Important:** LIS is a full natural language, not a word-for-word gesture encoding. EquaAI will not claim automatic LIS interpretation or authoritative sign translations without Deaf-community leadership and qualified review. LIST, Malossi and Lorm are distinct approaches requiring co-design and validation with deafblind people and their organizations.

## Run the mobile prototype
Serve the repository over HTTPS (or localhost for development), then open mobile/ in a browser:
~~~bash
python -m http.server 8000
~~~
Open http://localhost:8000/mobile/ on the same computer. Phone installation requires HTTPS and browser support.

## Windows desktop
Requirements: Windows 10/11 and Python 3.10+. Start with:
~~~powershell
py main.py
~~~
For local inference, install Ollama and a model compatible with your hardware. Hosted providers may charge fees and apply their own terms.

## Models and licences
Open weights do not automatically mean open-source software. Model licences are separate from EquaAI's source licence; check each model's current terms and hardware requirements.

## Development status
This is an early prototype, not a production-ready accessibility communicator or universal AI service. See ROADMAP.md, ACCESSIBILITY_ARCHITECTURE.md, ACCESSIBILITY_TEST_PLAN.md, COMMUNITY_ACCESSIBILITY.md and CONTRIBUTING.md.

## Founding charter
EquaAI's foundational community rules are in CHARTER.md. Everyone may contribute creatively, technically or voluntarily with funds when an official transparent funding channel is established. Pseudonymous participation is welcome. The community edition must not be appropriated or made exclusive.

## Principles
1. Open participation and transparent development.
2. Privacy, security and user control.
3. Explicit, revocable consent for any resource sharing.
4. Accessibility work led and tested by the people who use it.
5. No claims of unlimited free compute, guaranteed income or automatic equal wealth distribution.

## Licence and governance
- Software: LICENSE (GNU AGPL-3.0-only).
- Governance: GOVERNANCE.md.
- Contributions and copyright: CONTRIBUTOR_POLICY.md.
- Name and logo: TRADEMARK_POLICY.md.
- Donations and reporting: FUNDING_TRANSPARENCY.md.
- Repository, domains and account security: ASSET_CUSTODY_POLICY.md.
- Italian legal establishment: LEGAL_FOUNDATION_CHECKLIST.md.
- Brief for counsel: DRAFT_STATUTE_OUTLINE.md.

**Important legal status:** the selected direction is an independent non-profit steward governed with community accountability, but no entity has yet been incorporated. The repository is currently hosted under an individual GitHub account. These proposed policies do not themselves transfer ownership, create an asset lock, register a trademark, authorize fundraising or confer ETS status. Those steps require professional legal/tax review and formal completion.

**Important licence limitation:** AGPL protects users' freedoms and keeps covered derivatives under copyleft; it does not prohibit selling copies, paid hosting, support or other services. It preserves recipients' licence rights and requires corresponding source in the cases defined by the licence. EquaAI's commitment is that the community source remains available under the same licence and that no one can make the community edition exclusive.
