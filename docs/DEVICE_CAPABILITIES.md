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
| GPU / WebGL / WebGPU | Detects whether browser graphics APIs are exposed | Does not reveal a reliable GPU model, memory size or utilization |
| WebNN / AI runtime | Detects the WebNN API when exposed | Does not prove that inference uses a physical NPU |
| Screen orientation / Wake Lock | Reads current orientation; briefly tests a screen wake lock on click | Does not force rotation; wake lock is automatically released |
| Clipboard / system share | Detects clipboard and operating-system share APIs | Does not read or overwrite clipboard data or share content during detection |
| Audio output / QR detection | Detects audio output selection and Barcode Detection APIs | Does not enumerate private device names or start the camera during detection |
| Camera torch | Offers a short, user-triggered test through camera track constraints | Requests camera permission only after the user presses the test; stops the stream afterwards |

## Further capabilities and native-only integrations

The PWA can add or improve browser-mediated use of geolocation, camera/photo selection, microphone, audio output, supported motion and environmental sensors, Bluetooth LE, NFC, notifications, screen capture, USB, serial, HID, MIDI, battery status, storage estimates, clipboard, operating-system sharing, screen orientation, wake lock, barcode detection, WebGL/WebGPU and (where implemented) WebNN.

Availability is not uniform and API detection is not proof that the underlying hardware is present or usable. Some operations need a separate user action and permission, and some APIs are experimental, unavailable in embedded WebViews, or disabled by the browser. GPU/WebNN detection does not reveal the exact GPU/NPU model or utilization.

A separate native Capacitor/Android phase is needed for additional platform capabilities such as supported proximity/Hall sensors, richer camera/flash control, native geofencing, selected device-management APIs, and platform-specific sensor access. Each integration needs a maintained plugin or a narrowly scoped native bridge, minimum manifest declarations, runtime consent, lifecycle cleanup, and real-device tests. Wi-Fi scanning/SSID, SIM/radio details, exact SoC temperature, arbitrary physical-button interception, raw biometric data, and satellite SOS are restricted or system-owned and must not be presented as universally accessible EquaAI features.

## Position in the wider EquaAI product

The device Hub described here is a **device-capability workspace**, not the whole EquaAI Hub. It is one adapter category in the wider [Universal Activity Hub architecture](UNIVERSAL_ACTIVITY_HUB_ARCHITECTURE.md), alongside creative, productivity, research, communication, development, automation and AI/service workspaces. Device-specific APIs must be exposed through shared capability contracts and separately tested platform adapters; the web/PWA, Android, iOS, Windows, Linux and macOS versions will not have identical hardware access.

## Native Android bridge (partial implementation)

The Capacitor Android build now includes a local `EquaAIDevice` plugin. It is intentionally an additive adapter: the PWA remains usable without it, and native methods are called only from explicit controls in the device Hub.

Implemented in the native bridge source and APK build workflow:

| Capability | Native Android implementation | Permission / boundary |
|---|---|---|
| Device profile | manufacturer/model and Android version, CPU logical cores, supported ABI list, total/available RAM, app-private free storage, display metrics, OpenGL ES version, output audio types and vibration availability | Local profile only; no serial, advertising ID or exact device fingerprint |
| Battery and thermals | Battery percentage/charging state, battery-pack temperature, Android thermal severity and power-save mode | Battery temperature is not SoC temperature; thermal API exposes a coarse severity, not each component's exact temperature |
| Haptics and audio routing | Short user-triggered vibration; aggregate output-device type list | No audio content is captured; does not switch routes or expose private device names |
| Sensors | Inventory and one-shot samples for accelerometer, gyroscope, magnetometer, proximity, light, pressure, rotation vector, gravity, linear acceleration, step counter/detector, humidity and ambient temperature | A single read is started by a user action, times out after 3 seconds and is stopped when the app leaves foreground |
| Location | One-shot Android location request | Coarse/fine runtime permission requested only on click; no background location or geofencing; result is not uploaded |
| Camera flash | Time-limited torch test through CameraManager | Camera permission requested only on click; flash is automatically switched off after the short test or when the app pauses |
| Bluetooth LE | Foreground scan with an 8-second bound and unique-device count | Android 12+ uses BLUETOOTH_SCAN; older versions request fine location; no connection, name, MAC or persistent scan history |
| NFC | Foreground read-only reader mode; reports technology types and NDEF support | Stops on pause; does not return tag ID, read raw payload or open URLs |
| Biometrics | System BiometricPrompt and enrollment status | Returns only authentication success/failure; biometric samples and templates remain with Android |
| IR, UWB, USB, telephony | Detects hardware feature flags; IR carrier ranges and USB attached-device count where exposed | No IR command transmission, UWB ranging, USB device I/O, SIM contents, IMEI or radio identifiers |
| Connectivity | Active Wi-Fi/cellular/Ethernet/VPN transport and metered/validated state | SSID, passwords and scan results are not read |

The Android build workflow copies the native plugin into the generated Capacitor project, declares optional hardware features, adds the minimum permission declarations and registers the plugin in `MainActivity`. The PWA uses the browser adapter when opened in Chrome; the native bridge is available only in the Android APK.

These changes still require a successful Android CI build and physical-device validation. Hardware/API support flags are not proof that a sensor is calibrated or that a feature will work on every OEM build. Denied permissions remain denied until the user changes them in Android Settings; EquaAI does not repeatedly prompt or try to bypass the OS.

Do not request broad permissions as a bundle. No background scan, silent capture, always-on GPS, arbitrary system-button interception or privileged API access is added.

For location, the Capacitor Geolocation plugin documents coarse/fine location declarations and an optional GPS hardware feature: https://next.capacitorjs.com/docs/apis/geolocation

For photo selection and camera capture, Capacitor Camera uses the system photo picker where available and documents the required platform usage descriptions: https://capacitorjs.com/docs/apis/camera

For Web Bluetooth, Web NFC and Device Motion, support is limited or experimental and requires secure contexts/user activation on supported browsers:
- https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API
- https://developer.mozilla.org/en-US/docs/Web/API/Web_NFC_API
- https://developer.mozilla.org/en-US/docs/Web/API/DeviceMotionEvent/requestPermission_static

## Multimodal AI is a separate milestone

The current EquaAI chat endpoint accepts text messages. The media viewer is deliberately local-only. A later multimodal feature must separately define accepted image/video formats, file-size limits, on-device versus cloud processing, retention, explicit upload consent, and provider/model compatibility before sending media to any AI service.
