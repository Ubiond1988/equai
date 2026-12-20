# EquaAI mobile architecture

## Current deliverable

The `mobile/` directory is a responsive PWA prototype. It demonstrates the mobile information architecture, a limited Braille preview and optional haptic feedback. It is not yet a full AI chat client or a native Android/iOS application.

## Target architecture

- **Shared product layer:** conversation model, user preferences, accessibility settings and provider-neutral AI request format.
- **PWA client:** responsive browser UI, installable where supported, static offline shell.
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
