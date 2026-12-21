# EquaAI Mobile

This folder contains the responsive mobile web client used by the PWA and the Capacitor Android wrapper.

## Run locally

From the repository root:

```bash
python -m http.server 8000
```

Open `http://localhost:8000/mobile/`.

For PWA installation on a phone, deploy the folder over HTTPS. Installation and offline behaviour vary by browser and operating system.

## Current prototype features

- Responsive interface and adjustable text size.
- Basic Latin-to-Unicode-Braille preview (not certified Italian Braille transcription).
- Optional, user-triggered vibration sample when supported by the browser/device.
- Explanatory sections for LIS/LIST, Malossi and Lorm, with explicit limitations.
- Chat UI prepared to call the Universal AI Gateway using an administrator-provided URL and access token, with explicit cloud-consent checkbox.

## Important limitations

- The mobile chat requires a reachable, HTTPS Gateway deployment and valid access token. The repository Gateway is a local development prototype and is not a public service.
- Do not expose the development Gateway directly to the Internet or put provider API keys in the mobile client.
- Native Android APK generation is handled by the repository GitHub Actions workflow; the APK must still pass a successful build and device test before being considered ready.
- No iOS native package is provided yet.
- Full Italian Braille transcription, real-time LIS/LIST translation, signing avatars, and Malossi/Lorm hardware output are not implemented.
- Haptic output is not guaranteed on every browser/device.

Communication-system mappings and media require co-design and review by the relevant communities before production use.
