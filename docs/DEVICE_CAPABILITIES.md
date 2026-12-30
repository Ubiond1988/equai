# EquaAI device capabilities and consent design

## Privacy model

EquaAI does not request all device permissions at startup. Each capability has a separate, user-triggered action, a visible status, a narrow purpose, and a stop path where an operation can remain active. A denied or unsupported capability does not block chat. The app must never imply that browser support is equivalent to native Android support.

The browser Permissions API can inspect some permission states, but a general programmatic revoke operation is not available. Users revoke access from site settings or Android Settings > Apps > EquaAI > Permissions. See MDN's Permissions API documentation: https://developer.mozilla.org/en-US/docs/Web/API/Permissions_API

## Implemented in the mobile PWA

| Capability | Current behaviour | Privacy boundary |
|---|---|---|
| Photos and videos | Android/browser file picker, local thumbnail preview, in-app viewer | Files remain local; they are not added to the text chat payload |
| Remote image/video links | In-app viewer for recognized HTTP(S) media URLs | Opened only after a click; ordinary links keep normal navigation |
| Location | One-shot Geolocation request | No background tracking and no coordinates sent to the Gateway |
| Camera | User-triggered camera preview | Stream stopped from Settings; no recording or upload |
| Bluetooth LE | User chooses a device using Web Bluetooth | No automatic pairing or connection |
| NFC | Read compatible NDEF tags while scanning is active | Starts on click, can be stopped, does not auto-open tag URLs |
| Wi-Fi/network | Shows only coarse network information when exposed by the browser | No SSID/password access or Wi-Fi network scanning from the PWA |
| Motion sensors | Short accelerometer/gyroscope sample | Listener removed after sample/timeout or when stopped |
| Notifications | Requests browser notification permission | Does not send a notification during the permission test |
| Screen capture | User chooses a display/window for a preview | Capture stops when ended by the user or from Settings |
| USB, Serial, HID, MIDI | Explicit browser chooser or permission action when supported | Selection only; no data is read or written by the test |

## More capabilities that can be added

The broader device capability catalogue includes microphone and audio output, camera/photo library, GPS and geofencing, Bluetooth Classic/BLE, NFC, Wi-Fi Direct and local-network devices, accelerometer, gyroscope, magnetometer, proximity and ambient-light sensors, barometer, screen orientation, haptics/vibration, battery/charging state, clipboard, notifications, screen capture, wake lock, USB, serial/COM, HID peripherals, MIDI instruments, barcode/QR scanning, biometric/passkey authentication, file storage, and operating-system sharing.

Availability is not uniform. Some are exposed by web APIs; others require native Capacitor/Android plugins, manifest declarations and platform-specific consent screens. Wi-Fi scanning/SSID and background location are not implemented by this PWA.

## Native Android phase

The repository's current mobile site does not contain a complete native-permission bridge for every listed capability. Before adding native access, implement only the feature needed, add the minimum Android manifest declarations, use runtime permission APIs where Android requires them, describe the purpose in the UI, handle denial and revocation, and add tests on a real device. Do not request broad permissions as a bundle.

For location, the Capacitor Geolocation plugin documents coarse/fine location declarations and an optional GPS hardware feature: https://next.capacitorjs.com/docs/apis/geolocation

For photo selection and camera capture, Capacitor Camera uses the system photo picker where available and documents the required platform usage descriptions: https://capacitorjs.com/docs/apis/camera

For Web Bluetooth, Web NFC and Device Motion, support is limited or experimental and requires secure contexts/user activation on supported browsers:
- https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API
- https://developer.mozilla.org/en-US/docs/Web/API/Web_NFC_API
- https://developer.mozilla.org/en-US/docs/Web/API/DeviceMotionEvent/requestPermission_static

## Multimodal AI is a separate milestone

The current EquaAI chat endpoint accepts text messages. The media viewer is deliberately local-only. A later multimodal feature must separately define accepted image/video formats, file-size limits, on-device versus cloud processing, retention, explicit upload consent, and provider/model compatibility before sending media to any AI service.
