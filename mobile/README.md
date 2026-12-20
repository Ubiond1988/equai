# EquaAI Mobile PWA prototype

This folder contains a responsive Progressive Web App shell for phones and tablets.

## Run locally

From the repository root:

```bash
python -m http.server 8000
```

Open `http://localhost:8000/mobile/`.

For home-screen installation on a phone, deploy this folder over HTTPS. PWA installation and offline behaviour vary by browser and operating system. This is a web prototype, not a native Android or iOS app.

## Prototype features

- Responsive interface and adjustable text size.
- Basic Latin-to-Unicode-Braille preview.
- Optional, user-triggered vibration sample when the browser supports `navigator.vibrate`.
- Explanatory sections for LIS/LIST, Malossi and Lorm with explicit limitations.

## Not implemented yet

- Native app-store builds.
- Full Italian Braille transcription.
- Real-time LIS/LIST translation or avatar signing.
- Malossi/Lorm tactile output hardware.
- Guaranteed haptic output on iOS.
- AI backend integration in the mobile client.

All communication-system mappings and media require co-design and review by the relevant communities before production use.
