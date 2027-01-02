# EquaAI Network Fabric — multi-topology and IoT architecture

Status: proposed architecture and staged integration plan. This document does not claim that the listed radios, mesh protocols or LPWAN services are already implemented.

## 1. Objective

Extend EquaAI from the first WebRTC P2P messaging experiment toward an optional, community-operated network fabric that can use:

- peer-to-peer (P2P) links;
- ad hoc local networks;
- mesh networks;
- star and star-of-stars topologies;
- crowdsourced volunteer nodes and resources;
- IoT devices and gateways;
- LPWAN networks, including LoRaWAN and cellular LPWAN such as NB-IoT/LTE-M.

These terms describe different layers and are not competing radio protocols. P2P, mesh, ad hoc and star describe communication relationships or topology. Crowdsourced describes who contributes nodes/resources and under what governance. IoT describes connected devices and applications. LPWAN describes a family of long-range, low-power network technologies. EquaAI must therefore use a **network-fabric abstraction** with pluggable transport and gateway adapters, not one monolithic protocol.

## 2. Design principles

1. **Free-first and local-first:** prefer a direct local path and user-owned devices. No paid relay, cloud or cellular service is selected silently.
2. **Disabled by default:** discovery, advertising, relaying, sensing, file transfer and compute contribution start OFF.
3. **Granular consent:** separate permissions for joining a network, discovering peers, relaying traffic, sharing files, offering compute, exposing IoT telemetry, and controlling devices.
4. **Visible network path:** show whether traffic is direct, local, relayed, gateway-routed or cloud-routed. Do not promise anonymity or direct connectivity where a relay is in use.
5. **Least privilege:** a node advertises only the capabilities needed for the selected purpose. No arbitrary remote shell, filesystem access or code execution.
6. **Fail closed:** unknown peer, untrusted certificate/key, expired consent, invalid signature, unsupported protocol or quota exhaustion means reject or pause.
7. **Human control:** a participant can pause, disconnect, revoke, block a peer and remove a device at any time. No automatic merge or production rollout.
8. **Hardware honesty:** EquaAI must distinguish browser API availability, native OS support, radio-chip support, external gateway hardware and an actually tested connection.

## 3. Concept map

| Requested capability | What it means in EquaAI | Typical implementation |
|---|---|---|
| P2P | Two peers communicate without a central message broker carrying the data | Existing WebRTC DataChannel alpha; optional local transports |
| Ad hoc | Devices form a temporary network for a specific session/place | Wi-Fi Aware, Wi-Fi Direct, Bluetooth or a local Wi-Fi LAN, depending on platform |
| Mesh | Nodes relay packets for other nodes across multiple hops | Bluetooth Mesh, Thread, or a separately designed IP mesh |
| Star | End devices connect through a central access point, broker or gateway | Wi-Fi/Ethernet AP, MQTT broker, cellular base station |
| Crowdsourced | Volunteers contribute explicitly selected connectivity, relay, compute, storage or approved sensor data | Signed volunteer-node protocol, quota/policy service and federated scheduler |
| IoT | Sensors, actuators and embedded devices exchange telemetry and commands | MQTT 5, HTTPS, CoAP and vendor/device adapters |
| LPWAN | Long-range, low-power links for small messages and battery devices | LoRaWAN gateway/network server or carrier NB-IoT/LTE-M service |

A LoRaWAN deployment commonly uses a **star-of-stars** arrangement: end devices send to one or more gateways, and gateways forward traffic to network/application servers. LPWAN is not a suitable default transport for chat media, large files or general AI prompts. It is best reserved for small telemetry, status and carefully bounded commands.

## 4. Target architecture

```
EquaAI clients
  PWA | Android native | Windows/Linux desktop | IoT gateway/node
                         |
                Network Fabric API
                         |
       Capability Registry + Policy Engine
                         |
          Path Selection / Network Scheduler
      _____________|______________|______________
     |             |              |              |
  Direct/P2P    Mesh adapters   Star/gateway   LPWAN bridge
  WebRTC        BLE Mesh        MQTT broker    LoRaWAN NS
  Wi-Fi Aware   Thread          Wi-Fi/Ethernet  NB-IoT/LTE-M
  LAN/BT        IP mesh         cellular AP    carrier service
     |             |              |              |
     +-------------+--------------+--------------+
                         |
               Secure message envelope
                         |
           EquaAI services and approved nodes
         messaging | files | AI jobs | IoT events
```

### Planes

**Data plane:** carries encrypted peer messages, approved file chunks, IoT telemetry and authorized compute-job envelopes. Prefer direct paths when available. Gateways and relays forward only the traffic types they are authorized to carry.

**Control plane:** handles registration, short-lived rendezvous, network membership, capabilities, key rotation, policy, quotas and revocation. A coordinator may help peers find each other but should not become a mandatory message/file content store.

**Management plane:** provides the user's network status, device list, consent receipts, resource budgets, abuse reports and audit events. Telemetry must not contain chat content, file contents, keys or raw sensor streams.

## 5. Core interfaces

Define provider-neutral interfaces before adding radio-specific dependencies:

- `NetworkAdapter`: discover/start/stop/connect/disconnect, report platform requirements and expose a capability profile.
- `PeerSession`: authenticated session, negotiated protocol version, peer identity, expiry and connection-path metadata.
- `MessageTransport`: send/receive bounded encrypted envelopes with ordering/acknowledgement semantics.
- `RelayAdapter`: forward only approved packet classes, with hop limits, loop prevention, quotas and explicit relay consent.
- `IoTAdapter`: register a device, validate its identity, publish telemetry and dispatch allowlisted commands.
- `LPWANBridge`: translate bounded application messages to/from a configured network server; never expose radio/network-server credentials to a mobile client.
- `VolunteerNodeAgent`: offer selected resources and accept only signed, authorized, bounded tasks.
- `NetworkPolicyEngine`: decide eligibility using consent, trust, data sensitivity, latency, throughput, battery, data budget, cost, reachability and allowed destinations.

Every adapter must declare its transport type, minimum OS/API level, hardware needs, supported payload/throughput class, whether it can relay, background limitations, metadata exposure, expected cost and test status.

## 6. Transport and protocol choices

### 6.1 P2P and ad hoc

- Keep the current WebRTC P2P experiment as the first adapter and complete its security review before widening its use.
- Evaluate Wi-Fi Aware (Neighbor Awareness Networking) for Android devices that actually support it. Android's API allows nearby discovery and direct device connections, but chipset/device availability varies.
- Evaluate Bluetooth LE for discovery and small control messages. Do not treat ordinary BLE links as a general high-throughput mesh.
- Evaluate Wi-Fi Direct or an established nearby-device API for native Android only after checking current OS permission and radio-management rules.
- Keep a LAN adapter for devices intentionally paired on the same trusted Wi-Fi/Ethernet network.

The PWA may use browser-exposed APIs only. Native Android capabilities must be implemented in a native/Capacitor layer with the minimum permissions and real-device tests. Browser support is not proof of radio or mesh support.

### 6.2 Mesh

Evaluate one mesh technology at a time:

- **Bluetooth Mesh:** suitable for many-to-many device control and small messages with managed relay behavior. Relay nodes, hop limits and duplicate suppression must be configured to avoid unnecessary radio traffic.
- **Thread:** low-power IPv6 mesh for compatible IoT devices. EquaAI should integrate through a Thread Border Router or an approved platform controller rather than pretending a browser PWA can act as a Thread radio.
- **IP mesh/ad hoc routing:** a separate later research track; requires route discovery, loop prevention, TTL/hop limits, congestion handling and partition recovery.

Mesh forwarding must be opt-in per node. A phone must not become a relay merely because Bluetooth is enabled.

### 6.3 Star and star-of-stars

Use a star topology when a stable coordinator is beneficial: an owned gateway, MQTT broker, local server or cloud coordinator. Add redundancy and a local fallback where possible so the star coordinator is not an avoidable single point of failure.

Use star-of-stars through LPWAN gateways where the underlying network requires it. Gateways forward traffic to a network server; they do not automatically become EquaAI AI compute nodes.

### 6.4 IoT application protocols

- MQTT 5 over TLS for broker-based telemetry, commands and events.
- CoAP over DTLS/OSCORE where constrained-device support and deployment justify it.
- HTTPS for device provisioning, management APIs and gateways.
- Use protocol adapters and a normalized EquaAI event schema; never pass raw MQTT credentials into the PWA.

Device commands must be allowlisted, signed, scoped to a specific device/action, expire quickly, include anti-replay counters and require explicit device-owner authorization. Dangerous actions require a second confirmation or physical device-side approval. Telemetry access and actuator control are separate consents.

### 6.5 LPWAN

- **LoRaWAN:** integrate through a configured network/application server and gateway, using its authenticated APIs/webhooks. A smartphone normally cannot act as a LoRaWAN radio gateway without external compatible hardware.
- **NB-IoT/LTE-M:** integrate through carrier/modem or IoT platform APIs. Availability, SIM plan, roaming and data costs depend on the operator and country.
- LPWAN payloads should be compact, bounded and non-sensitive by default. Do not transport images, video, large files or interactive AI conversations over LPWAN.
- Keep LoRaWAN network keys and carrier credentials in the gateway/secret manager, never in the app or repository.

## 7. Crowdsourced network and compute

Crowdsourcing is a governance and participation layer across the transports, not a radio protocol.

Each volunteer chooses independently whether to contribute:
- peer discovery/rendezvous assistance;
- message relay bandwidth;
- storage for explicitly shared, encrypted content;
- CPU/GPU for approved AI jobs;
- approved, purpose-limited IoT measurements.

For each contribution, show recipients, data categories, bandwidth/storage/compute limits, battery/charging rules, duration, potential cost, and how to pause or leave. Require fresh consent after a material change.

Volunteer nodes must:
- have a cryptographic identity and revocable membership;
- advertise coarse capability bands, not detailed device fingerprints or precise location;
- accept only allowlisted protocol messages and signed job manifests;
- enforce per-task CPU, memory, disk, bandwidth, time and concurrency ceilings;
- run inference in a restricted worker process/container where supported;
- have no arbitrary shell, filesystem or unrestricted outbound network access;
- treat received prompts and peer-produced results as untrusted;
- return bounded results that the requester validates;
- never receive account tokens, provider keys, private keys or unrelated chat history.

The first distributed-compute release should dispatch independent, non-sensitive jobs to a visible desktop worker running a local model. Do not begin with model-weight sharding or background phone compute. A PWA must not promise reliable always-on work while suspended or closed.

## 8. Network path selection

The scheduler evaluates the following order, subject to the user's settings and request sensitivity:

1. Same-device/local inference or local device integration.
2. Trusted direct connection on the user's LAN.
3. Explicitly paired direct P2P/ad hoc connection.
4. Approved mesh path or user-owned gateway.
5. User-authorized relay or star coordinator.
6. LPWAN only for compatible IoT telemetry/commands.
7. Optional remote provider only through the existing separately consented Gateway policy.

This is a policy order, not a guarantee that every path exists. The scheduler must present a clear reason when a path is unavailable. It must not silently switch to a paid network, a remote AI provider or a third-party relay.

For each connection, expose path type, peer/gateway identity, local vs remote scope, relay use, last successful check and data/resource estimates. Avoid displaying precise location unless a feature needs it and the user specifically authorizes it.

## 9. Security, privacy and abuse controls

- Mutual peer/device authentication and signed, expiring membership credentials.
- End-to-end encryption for private P2P messages and files; relays should not receive plaintext.
- Device-specific authorization and least-privilege scopes.
- Replay protection, nonce/counter validation, bounded payload sizes and protocol-version checks.
- Hop count/TTL, deduplication cache, loop prevention and congestion limits for mesh/relay traffic.
- Per-peer and global limits for connections, messages, file chunks, storage, compute jobs and network usage.
- Secure provisioning and key rotation for IoT nodes; revocation for lost or compromised devices.
- No universal trust score or automatic acceptance of a volunteer node.
- No command that opens locks, changes safety-critical settings or operates hazardous equipment without additional safeguards and appropriate domain review.
- Clear privacy notices for IP metadata, radio identifiers, device presence, telemetry and any gateway/cloud processing.
- Dependency licence, maintenance and security review before adopting a mesh stack or IoT SDK.

## 10. Platform support boundaries

| Platform | Initial realistic support | Important limits |
|---|---|---|
| PWA on Android | WebRTC P2P, selected browser device APIs, foreground sessions | Browser permission and lifecycle limits; no general-purpose control of Wi-Fi radios, Thread or LoRaWAN |
| Native Android | WebRTC plus selected Wi-Fi/Bluetooth/NFC APIs and compatible native libraries | Device/OS/chipset variability; runtime permissions and user radio enablement; background limits |
| Windows/Linux desktop | LAN, WebRTC, local gateway and visible volunteer compute worker | Mesh/LPWAN typically needs compatible adapters or external hardware |
| IoT gateway | MQTT/CoAP, Thread border-router integration, LoRaWAN network-server bridge | Secure provisioning, key storage, vendor compatibility |
| LPWAN end device | Telemetry and tightly bounded commands through a gateway/network service | Requires compatible radio/modem, network coverage and usually a service plan or own infrastructure |

On Android, the Nearby Connections API's radio behavior is changing: the Android Developers announcement dated 20 July 2026 says apps should not assume the API will switch Wi-Fi/Bluetooth on automatically; users may need to enable radios themselves. Design the user flow to explain this and request manual action rather than silently toggling radios.

## 11. Proposed repository structure

Keep network fabric modular and optional:

```
network/
  README.md
  schemas/
    peer-envelope.schema.json
    device-capability.schema.json
    iot-event.schema.json
    volunteer-job.schema.json
  core/
    network-manager.mjs
    adapter-registry.mjs
    path-scheduler.mjs
    policy-engine.mjs
    consent-ledger.mjs
    peer-identity.mjs
  adapters/
    webrtc/
    lan/
    wifi-aware-native/
    bluetooth-le/
    bluetooth-mesh-native/
    thread-border-router/
    mqtt/
    coap/
    lorawan-bridge/
    cellular-lpwan/
  volunteer/
    node-agent/
    resource-limits/
    job-validation/
  security/
    threat-model.md
    provisioning.md
    incident-response.md
  tests/
    adapter-contract.test.mjs
    policy-routing.test.mjs
    consent-revocation.test.mjs
    replay-and-signature.test.mjs
    resource-limits.test.mjs
```

The proposed structure is a target, not a mandate to create empty packages. Implement only a tested adapter and its contract. Keep existing `mobile/p2p.mjs` as a small client integration until a refactor is justified.

## 12. Phased implementation plan

### Phase 0 — inventory and architecture
- Map the current P2P alpha, device capability catalogue, gateway, Cloudflare Worker and native wrapper.
- Define schemas, capability flags, consent scopes and threat model.
- Confirm radio and device support on the target POCO X6 Pro and at least one second Android device.
- No new third-party dependencies until licence/maintenance/security review is recorded.

### Phase 1 — Network Fabric core + current P2P adapter
- Define `NetworkAdapter`, peer identity, capability registry, policy engine and status reporting.
- Adapt the existing WebRTC alpha without weakening its trust checks.
- Add contract tests and independent consent/revocation controls.
- No mesh relay, IoT control or crowdsourced compute enabled yet.

### Phase 2 — Star coordinator and LAN operation
- Add optional rendezvous/presence service and a LAN adapter.
- Use a broker/coordinator only for discovery, coordination or explicitly authorized message routing.
- Add service health, rate limits, session expiry and local-only mode.

### Phase 3 — IoT application layer
- Prototype MQTT 5 telemetry with a local broker and simulated devices.
- Add device enrollment, signed allowlisted commands and audit history.
- Add Thread Border Router integration only with compatible hardware and a real-device test.

### Phase 4 — Mesh prototype
- Select either Bluetooth Mesh or Thread as the first hardware-backed prototype based on available test devices.
- Implement relay opt-in, hop/TTL limits, duplicate suppression and network-partition tests.
- Do not present mesh support as available in the PWA unless a native/hardware path is actually verified.

### Phase 5 — LPWAN bridge
- Prototype LoRaWAN through a network-server sandbox or owned gateway; separately assess NB-IoT/LTE-M operator integration.
- Restrict traffic to compact telemetry/status and authorized commands.
- Document hardware, coverage, airtime, regional frequency and service-cost assumptions.

### Phase 6 — crowdsourced relay and compute
- Launch with trusted volunteers and visible desktop nodes only.
- Add independent opt-ins for relay, storage and compute; enforce quotas and revocation.
- Start with non-sensitive independent AI jobs; run privacy, sandbox, abuse and resource-exhaustion tests.
- Open broader enrollment only after security and operations review.

## 13. Acceptance criteria

A network adapter is not complete until:
- It reports real platform/hardware support and tested status honestly.
- No discovery, advertising, relaying, sensing or compute contribution starts before the matching consent.
- Consent scopes are independent, visible, versioned and revocable.
- Every peer/device is authenticated and can be blocked/revoked.
- Invalid, expired, replayed, oversized and unauthorized messages are rejected.
- Mesh/relay paths enforce hop limits, deduplication and bandwidth ceilings.
- IoT commands are device-scoped, allowlisted, signed, expiring and auditable.
- LPWAN integrations prove hardware/network-server connectivity and enforce payload limits.
- Volunteer workloads cannot execute arbitrary code or exceed resource policies.
- The user can see the chosen path and whether any third party/gateway is involved.
- Tests use simulators/mocks by default and real hardware only in an explicit test plan.
- CI, dependency/licence, security, privacy and accessibility reviews pass before merge or release.

## 14. Official technical references

- Android Wi-Fi Aware overview: https://developer.android.com/develop/connectivity/wifi/wifi-aware
- Android Nearby Connections radio behavior update (20 July 2026): https://developer.android.com/blog/posts/upcoming-changes-to-the-nearby-connections-api
- Bluetooth Mesh FAQ: https://www.bluetooth.com/learn-about-bluetooth/feature-enhancements/mesh/mesh-faq/
- Thread networking overview: https://developer.apple.com/documentation/threadnetwork/
- LoRaWAN architecture (The Things Network): https://www.thethingsnetwork.org/docs/lorawan/architecture/
- LoRa Alliance LoRaWAN overview: https://lora-alliance.org/about-lorawan-old/
- MQTT specifications: https://mqtt.org/mqtt-specification/

## 15. Related EquaAI architecture

- `docs/P2P_ARCHITECTURE_AND_INTEGRATION_PLAN.md` — initial messaging, file-transfer and distributed-compute plan.
- `docs/DEVICE_CAPABILITIES.md` — current PWA/native capability boundaries and consent model.
- `docs/UNIVERSAL_AI_GATEWAY.md` — provider-neutral inference routing and privacy rules.
- `docs/FREE_FIRST_EVOLUTION_ROADMAP.md` — free-first, local-first and community governance principles.

This document extends those plans; it does not mark any of the new adapters as implemented.
