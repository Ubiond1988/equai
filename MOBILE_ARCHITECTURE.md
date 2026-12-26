# EquaAI mobile architecture

## Current deliverable

The `mobile/` directory is a responsive PWA prototype with a basic authenticated chat client for a user-configured HTTPS Gateway, a limited Braille preview and optional haptic feedback. Chat transmission requires a Gateway URL, an access token and an explicit per-session cloud-consent choice. The URL may be stored locally; the token and consent are not persisted, and conversation history exists only in the active page session.

The current client does not connect directly to an Ollama host over plain HTTP on a local network: secure local-network pairing and certificate management remain unimplemented. Use a protected HTTPS Gateway endpoint; do not expose Ollama or the development Gateway directly to the Internet. The Android package reuses this PWA inside a Capacitor WebView and is currently a debug build, not a separately implemented native client or signed production release.

## Target architecture

- **Shared product layer:** conversation model, user preferences, accessibility settings and provider-neutral AI request format.
- **PWA client:** responsive browser UI, installable where supported, static offline shell, and a basic authenticated HTTPS Gateway chat flow. The service worker caches only known static app-shell assets, not authenticated API responses.
- **Native Android client:** platform-native accessibility, vibration/haptics, background and notification controls.
- **Native iOS client:** VoiceOver, Dynamic Type, system haptics and supported Braille-display interoperability.
- **Inference gateway:** optional self-hosted EquaAI gateway or user-selected provider. The gateway handles provider credentials server-side and exposes an authenticated, TLS-protected API.
- **Local inference:** optional connection to Ollama on the user's own computer or network. Pairing must be explicit; never expose an inference server directly to the public internet.

## Security requirements

- Never embed provider API keys in JavaScript, mobile app bundles or public repositories.
- Do not persist API keys in browser local storage. Production credentials belong in a secure backend or platform secure storage with explicit user consent.
- Use HTTPS for remote traffic. Require authentication, rate limits and request-size limits on any gateway.
- Make local-network pairing explicit and revocable. Warn users when connecting to an unencrypted or unknown endpoint.
- Keep microphone, camera, Bluetooth, location and contacts disabled until a feature requires them and the user grants permission.
- Minimize telemetry; no conversation content in analytics by default.

## Accessibility adapters

The shared conversation content is independent from its output format. Platform adapters expose:
- screen-reader semantics and focus management;
- Unicode Braille text and supported OS Braille-display pathways;
- configurable haptic events;
- reviewed LIS/LIST video resources;
- separately versioned Malossi and Lorm profiles;
- switch, keyboard, voice-control and touch alternatives.

The PWA uses browser capabilities only. Native clients must use supported platform APIs and must not claim device support based solely on a successful API call.

## Build sequence

1. Stabilize and test the PWA shell on Android Chrome, iOS Safari and desktop browsers.
2. Implement an authenticated provider gateway and connect mobile chat without exposing API keys.
3. Build Android and iOS clients after a platform and maintenance decision with contributors.
4. Integrate OS-level Braille displays and native haptics with device testing.
5. Release only after privacy, security and community-led accessibility review.
