# EquaAI — Quality assurance and test plan

This document defines the minimum repeatable checks for changes to EquaAI. A green CI run means automated checks passed; it is not proof of production readiness, security, accessibility conformance, or correct behaviour on every device.

## 1. Quality risks

| Risk | Required control |
|---|---|
| Regressions in desktop, PWA or Gateway | Automated checks on pull requests and relevant branch pushes |
| Gateway health/readiness, authentication and chat-routing regressions | HTTP-level tests for health, readiness, authentication and a mocked chat request flow |
| Gateway credential leaks or routing defects | Unit tests for provider filtering, authentication and rate limiting; never commit secrets |
| Mobile browser differences | Manual Android/iOS browser and device checks |
| Android build breaks | Reproducible debug APK workflow and install smoke test |
| Accessibility regressions | Keyboard, screen-reader, zoom, contrast, reduced-motion and assistive-technology testing |
| Privacy or consent failures | Test cloud consent, permission denial/revocation and secret-free logs |
| Unsupported claims | Publish limitations and test evidence; do not label prototypes production-ready |
| Unsafe resource-sharing nodes | Future tests for opt-in, resource caps, thermal/battery pause, isolation and immediate stop |

## 2. Automated CI checks

The quality workflow runs on pull requests and pushes to the Android integration branch. It compiles Python modules, runs offline standard-library unit tests, checks mobile JavaScript syntax, builds the web bundle, and does not require provider API keys, paid accounts or live AI services. The Gateway HTTP integration test submits a chat request through the real local HTTP handler and mocks only the upstream provider response; it verifies request forwarding, automatic provider selection metadata and the returned assistant message. This is not a live-provider or production end-to-end test.

## 3. Local commands

Run from the repository root:

```bash
python -m compileall -q main.py i18n.py gateway tests
python -m unittest discover -s tests -v
python tools/gateway_monitor.py http://127.0.0.1:8787
node --check mobile/app.js
npm run build:web
```

The Gateway monitor checks process health and provider readiness without sending chat content. These are regression/smoke checks, not tests against a live AI provider.

## 4. Manual release matrix

| Platform | Minimum test | Evidence |
|---|---|---|
| Windows 10/11 | Launch, local mode, missing Ollama, gateway consent, network failure | OS/version, result, logs with secrets removed |
| Android PWA | Install/update, offline shell, chat consent, keyboard, TalkBack, resume | Device/browser versions and result |
| Android APK | Install, launch, rotate/resume, network errors, accessibility | APK build run and device test |
| iOS PWA | Safari install behaviour, VoiceOver, resume/network transitions | Device/iOS version and result |
| Linux/macOS desktop | Launch and supported Python runtime | OS/Python version and result |

## 5. Accessibility gates

Use the detailed [Accessibility Test Plan](ACCESSIBILITY_TEST_PLAN.md). Before release: no unresolved critical/high-severity accessibility blocker; essential actions are keyboard and screen-reader reachable; zoom and contrast remain usable; reduced-motion is respected; Braille, LIS/LIST, Malossi and Lorm claims match implemented and community-reviewed features.

## 6. Security, privacy and reliability gates

- Never commit provider keys, Gateway tokens, user data or test credentials.
- Gateway tests use fake credentials and local/mock behaviour only.
- The chat request-flow integration test mocks the upstream provider; live-provider behaviour, provider quotas and model quality still require separate controlled tests.
- Cloud transmission requires explicit informed consent.
- The development Gateway remains loopback-only; do not expose it publicly.
- Test malformed, oversized and unauthenticated requests and provider outages.
- Future distributed nodes require sandboxing, resource ceilings, signed task definitions, data minimisation, revocation and security review before real workloads.

## 7. Bug report template

Include build/commit and platform; exact reproduction steps; expected vs actual result; severity (critical/high/medium/low); relevant logs with tokens, keys and personal data removed; and whether the issue is reproducible.

## 8. Release decision

A release candidate is acceptable only when CI is green, relevant manual platform checks are recorded, known limitations are published, and no release-blocking security/accessibility issue remains. A successful debug APK build alone is not release approval.
