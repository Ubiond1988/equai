# EquaAI Adaptive Device Capability Profile

Status: proposed architecture. This document defines runtime capability discovery and safe device adaptation; it does not claim that every adapter or native permission is implemented.

## 1. Product decision

EquaAI should adapt to the device the person is using at that moment and make the best safe use of the capabilities that device actually exposes. The same account and project may be used from a low-power phone, a powerful desktop, a tablet, a local server or an IoT gateway. The experience should adapt without assuming that all devices have the same radios, sensors, compute resources, APIs or permissions.

"Use all capabilities" means make all compatible capabilities available when useful and explicitly authorized, not activate every sensor, radio, background process or resource at startup.

## 2. Runtime profile

Create a short-lived, privacy-minimized capability profile when the app starts and refresh it when the app returns to the foreground, a permission changes, the user connects a peripheral, or system resource conditions materially change.

Suggested profile fields:

- Profile version, platform family, app runtime, OS API level (when available), browser engine (when relevant).
- Compute: CPU architecture/class where reliably available, worker/thread support, GPU/WebGPU/native acceleration availability, available inference runtimes, and a coarse performance band.
- Memory: coarse available-memory band, process limits where exposed, and safe working-set estimate.
- Storage: available app-managed storage band, persistent-storage support and quota state where exposed.
- Power: battery/charging state where exposed, low-power mode and user-configured compute limits.
- Connectivity: currently usable transports, online/offline state, local-network capability, coarse throughput/latency observations, metered-network state where exposed.
- Radios: capability and runtime permission status for Wi-Fi-related APIs, Bluetooth/BLE, NFC, cellular, Wi-Fi Aware/Direct or other platform-specific transports. Distinguish hardware support from permission and current radio state.
- Sensors: availability and permission status for location, camera, microphone, motion/orientation, barometer and other sensors.
- Peripherals: USB, serial, HID, MIDI, external displays, input devices and other supported peripherals.
- Media: image/audio/video codecs and capture/playback capabilities exposed by the platform.
- Accessibility: screen reader signals where exposed, reduced motion, text scaling, keyboard/switch pathways and haptics availability.
- Limits: foreground/background lifecycle, maximum safe payload, timeouts and platform restrictions.
- Observation time, expiry, and per-capability evidence source/confidence.

Do not collect serial numbers, advertising IDs, MAC addresses, IMEI, exact hardware fingerprints, contacts, SSIDs/passwords or precise location merely to build the profile. Do not send the full profile to a server by default. Keep it local; publish only the minimum coarse capability advertisement needed for a user-approved peer session.

## 3. Capability state model

Every capability must have one explicit state:

- Available: the platform and runtime expose it and it can be used without a new permission prompt.
- Needs permission: supported but requires a specific user action/permission.
- Needs hardware: requires an external or compatible device, radio or gateway.
- Unsupported: the platform does not expose it.
- Unknown: EquaAI cannot safely determine support.
- Temporarily unavailable: supported but unavailable now, for example camera busy, Bluetooth off or battery below the user's threshold.
- Denied: the user denied access; do not repeatedly prompt.
- Revoked: permission or consent was removed after prior authorization.

Never treat Unknown as Available. Never treat Available as consent to capture, transmit, relay or control.

## 4. Capability discovery layers

1. Portable runtime checks: use standard browser APIs only when available and in a secure context. Feature detection, not user-agent guesses, is the primary signal.
2. Native bridge: Android/Capacitor or desktop adapters report supported hardware features, OS permissions and native lifecycle restrictions. Ask only for the permission needed by the selected action.
3. Peripheral discovery: use explicit OS/browser chooser flows. A device is not connected until the user selects it and the connection is authorized.
4. Gateway/hardware adapters: an external LoRaWAN gateway, Thread Border Router, USB radio or sensor hub reports its own supported capabilities and firmware/protocol version.
5. User confirmation: when hardware or API support cannot be reliably detected, show a clear compatibility check rather than guessing.

Each adapter must expose probe, request-permission, start, stop and get-status operations, plus revoke/disconnect where appropriate. Permission revocation may need to happen in OS/site settings; the UI must explain that EquaAI can stop its own active use but cannot universally revoke OS-level permissions from a browser.

## 5. Adaptive feature and resource selection

Use a policy engine to match the user's requested task to current capabilities, permissions, resource limits and network policy.

Examples:

- AI inference: prefer same-device local inference when a supported runtime and sufficient resource budget exist; otherwise offer a paired local desktop/gateway or the already-consented remote Gateway route. Do not send data to peers/cloud merely because local inference is slow.
- Distributed compute: offer a task to a peer only when the user explicitly selects that route and the task is classified as eligible. The receiving device must separately opt in and approve the job.
- Images/video/audio: use local preview or processing first where available. Any upload to AI requires a separate disclosure and consent specifying destination, content type and size.
- P2P/mesh: choose only transports supported by the current device and authorized by both peers. Report whether a path is direct, LAN, mesh, gateway or relayed.
- IoT/LPWAN: use an external gateway/radio bridge where the phone lacks the necessary hardware. Do not emulate or claim radio capability that the device does not have.
- Accessibility: adapt output to available screen-reader, text-size, input, switch, braille/haptic and media capabilities without making an accessibility preference a condition for core chat.

Resource governor limits CPU/GPU, memory, storage, battery, thermal load, data usage, concurrent tasks and background duration. The user can set limits. EquaAI should lower quality, reduce concurrency, pause optional work or ask before exceeding a limit; it must not silently drain battery or mobile data.

## 6. Per-device UI

Provide a "This device" panel with:

- detected platform/runtime and last check time;
- capabilities grouped by compute, connectivity, sensors, media, peripherals and accessibility;
- state labels (available, permission needed, hardware needed, unsupported, temporarily unavailable);
- active sessions and current resource use;
- controls to enable/stop individual features and revoke EquaAI's active session;
- explanations for unavailable features and a safe alternative;
- a privacy view showing which capability data stays local and what is shared with peers/services.

Do not overwhelm people with a wall of permissions at first launch. Ask at the point of use, explain why, and keep each permission separate. Denial must not block unrelated app functions.

## 7. Cross-device continuity without hidden access

When a person moves from one device to another, EquaAI may rebuild a new local capability profile and offer a different execution path. It must not infer that a permission granted on one device applies to another. Device pairing, identity, data access, compute contribution, sensors and network relaying are independently authorized per device.

For a multi-device session, the coordinator should select a node using declared coarse capability bands and the user's policy. Do not expose detailed hardware identifiers or exact resource telemetry to other peers. A node can withdraw at any time; tasks must be cancelable and results validated.

## 8. Security and privacy requirements

- Keep the detailed device profile on-device unless the user initiates a feature that needs a subset.
- Never use device capability data as a covert tracking/fingerprinting mechanism.
- Do not request all OS permissions at startup.
- Separate permission from purpose-specific EquaAI consent and from peer consent.
- Validate native bridge messages and treat peripheral/IoT input as untrusted.
- Keep secrets, private keys, provider credentials and unrelated user data out of capability advertisements.
- Expire cached capability states and re-check after permission, OS, hardware or lifecycle changes.
- Log only coarse diagnostics needed for reliability; no sensor readings, raw location, media, prompts or stable hardware identifiers.
- Ensure all optional activity can be stopped and that background operation follows platform restrictions.

## 9. Test matrix and definition of done

Test the same workflows across at least:

- Android PWA in Chrome;
- Android native/Capacitor wrapper on a real device;
- Windows desktop on a modest machine;
- Windows/Linux desktop with a local inference runtime;
- a second Android device with different hardware;
- simulated IoT sensor and broker;
- external radio/gateway test fixture for any LPWAN or mesh adapter.

Tests must cover permission granted/denied/revoked, unsupported APIs, hardware missing, radio disabled, network loss, low battery, low memory, thermal/CPU limits, background/suspend/resume, adapter failure and fallback. Verify that fallback never changes a local request into a remote or paid request without explicit consent.

A capability is marked implemented only when the probe, consent flow, real action, stop/revoke path, accessibility behavior, resource limits and automated tests exist for that platform. A mocked API or successful feature detection alone is not proof of working hardware.

## 10. Repository integration

This profile complements:

- docs/NETWORK_FABRIC_ARCHITECTURE.md — network topology and transport adapters.
- docs/DEVICE_CAPABILITIES.md — current device API inventory and permission boundaries.
- docs/P2P_ARCHITECTURE_AND_INTEGRATION_PLAN.md — peer communication, transfer and distributed compute.
- docs/UNIVERSAL_AI_GATEWAY.md — local-first and explicitly consented remote inference.

Implement the capability registry and policy engine before expanding into many radio-specific integrations. Keep platform adapters optional so the base PWA remains lightweight.
