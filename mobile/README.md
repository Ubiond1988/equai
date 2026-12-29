# EquaAI Mobile

This folder contains the responsive mobile web client used by the PWA and the Capacitor Android wrapper.

## Run locally

From the repository root:

\`\`\`bash
python -m http.server 8000
\`\`\`

Open \`http://localhost:8000/mobile/\`.

For PWA installation on a phone, deploy the folder over HTTPS. Installation and offline behaviour vary by browser and operating system.

## Current preview features

- Responsive Matrix interface with an interactive avatar and accessible chat controls.
- Chat connected to the EquaAI Cloudflare Workers AI public demo Gateway.
- Automatic web search on each message using DuckDuckGo without an API key, with search snippets and source URLs passed to the AI as context.
- Optional Brave Search API integration on the Gateway through the `BRAVE_SEARCH_API_KEY` secret; the mobile app never receives the secret.
- Direct source-opening links in each AI answer, plus quick searches through Google, Bing, DuckDuckGo and Brave Search.
- Automatic Italian speech for each new AI answer (enabled by default), with a setting to disable it and a Stop control.
- Gateway address preconfigured; no bearer token or third-party provider API key is required for the current public demo.
- Gateway/model readiness checked automatically when the app opens and when the device reconnects.
- One-time, explicit cloud-consent action remembered on the current browser/device; it can be revoked in Settings.
- Conversation context retained in memory for the current page session only.
- Basic Latin-to-Unicode-Braille preview (not certified Italian Braille transcription).
- Optional, user-triggered vibration sample when supported by the browser/device.
- Explanatory sections for LIS/LIST, Malossi and Lorm, with explicit limitations.

## Important limitations

- This is a public preview, not a production multi-user service. The Gateway uses a temporary in-memory per-IP limiter and a limited Cloudflare Workers AI allocation; availability and free quotas are not guaranteed.
- The public preview does not require a token. Do not put provider API keys, passwords, health information or other sensitive data into the chat.
- Cloud processing starts only after the user activates the consent control. Consent is stored locally in the browser and can be revoked from Settings.
- A browser refresh clears the in-memory chat history. Persistent accounts and synced conversations are not implemented.
- The mobile client requires an available HTTPS connection to the deployed Gateway for AI replies. The UI shell can be cached, but chat is not available offline.
- Native Android APK generation is handled by the repository GitHub Actions workflow; any APK must pass a successful build and device test before being considered ready.
- No iOS native package is provided yet.
- Full Italian Braille transcription, real-time LIS/LIST translation, signing avatars, and Malossi/Lorm hardware output are not implemented.
- Haptic output is not guaranteed on every browser/device.

Communication-system mappings and media require co-design and review by the relevant communities before production use.

## P2P alpha — direct peer messaging

The first experimental P2P slice is available in the PWA settings drawer via the **P2P** button.

- P2P starts OFF and must be enabled temporarily on both peers.
- Pairing is manual: one peer creates an offer code, the other accepts it and returns an answer code.
- The messaging channel uses WebRTC DataChannels with browser DTLS transport encryption. Chat messages are additionally signed with an ephemeral ECDSA P-256 identity.
- Before chatting, both users must compare the displayed identity fingerprints over a separate trusted channel and confirm the peer identity.
- Keys and chat history are memory-only and are cleared when disconnecting, revoking consent or refreshing the page.
- This alpha does not configure STUN/TURN relays. It is intended for same-device testing or peers reachable directly on the same/private network; internet traversal across restrictive NATs is not guaranteed.
- Signaling codes are short-lived (10 minutes) and contain session network metadata. Share them only with the intended peer.
- File transfer and distributed AI compute are not implemented in this alpha. Their consent controls and workers will be added in later separately reviewed phases.

### Quick manual test (two tabs or two devices)

1. Open the EquaAI P2P preview in two browser tabs, or on two devices connected to the same Wi-Fi.
2. In both tabs open **P2P** and enable the temporary P2P consent.
3. On device A select **Crea invito** and copy the generated code.
4. On device B paste it into the received-code field and select **Accetta invito**. Copy the answer code.
5. On device A paste the answer and select **Completa connessione con la risposta**.
6. Compare the peer fingerprint shown on each side with the other device's local fingerprint using a separate trusted channel. Only after comparing, tick the identity-confirmation box on both devices.
7. Send a short test message in the direct P2P chat. Use **Disconnetti** to end the session and clear its temporary keys/history.

For a first test from one phone, use two Chrome tabs on that phone and compare the two tabs' displayed fingerprints. A second device on the same Wi-Fi is a better connectivity test. Do not use real or sensitive content in this alpha.
