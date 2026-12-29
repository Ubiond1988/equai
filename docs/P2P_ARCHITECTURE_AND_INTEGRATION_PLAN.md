# EquaAI P2P Architecture and Repository Integration Plan

Status: proposed architecture; this document does not implement a P2P runtime.
Decision: complete peer-to-peer capabilities, with participation strictly voluntary and explicit authorization.

## 1. Goals and non-negotiable rules

EquaAI will add an optional peer network for:
1. direct peer communication;
2. peer-to-peer file transfer and sharing;
3. distributed AI inference using resources explicitly offered by a peer.

The P2P layer preserves EquaAI's free-first, local-first and privacy principles.

- P2P is disabled by default. No peer discovery, listening socket, file sharing, or compute contribution starts before the user enables it.
- Consent is separate for communication, file sharing, and compute contribution. Enabling one does not enable the others.
- Each incoming file transfer and each compute job requires visible, revocable authorization. No blanket or implicit consent.
- Users can pause participation and disconnect immediately; revocation blocks new work and cancels queued work. In-flight cancellation is best-effort and must be reported.
- Local inference remains first choice. Distributed inference is an optional route, never an automatic cloud fallback.
- No prompts, files, credentials, or private keys are written to telemetry or routine logs.
- No peer may execute arbitrary code or access another peer's filesystem.
- P2P must not weaken existing gateway authentication, privacy filtering, or provider consent.
- Implementation proceeds on feature branches with CI, review, and explicit human merge. Main remains protected.

## 2. Proposed architecture

### Logical topology

    EquaAI PWA / Android wrapper / Windows desktop
                     |
              P2P Client Facade
                     |
           Consent & Policy Manager
             /        |          \
        Messaging  File Transfer  Compute Scheduler
             \        |          /
             Encrypted Peer Transport
               (WebRTC DataChannels)
                     |
             Signaling / Rendezvous
              (connection setup only)
                     |
                Other EquaAI peers

Optional coordination services:
- Cloudflare Worker + Durable Object: rendezvous, short-lived presence,
  session negotiation and rate limits; no message/file/prompt storage.
- TURN relay: connectivity fallback when direct ICE paths fail; relay
  transports encrypted packets and is not an inference provider.
- Local EquaAI Gateway/Ollama: local inference endpoint on the user's own
  device or explicitly paired private network.

Signaling is not the data plane. It exchanges short-lived connection metadata and WebRTC offer/answer/ICE candidates. After setup, peers exchange data directly when network conditions permit. A TURN relay may carry encrypted packets when direct connectivity is impossible; the product must not promise every session is a direct network path.

### Proposed repository layout

    p2p/
      README.md
      protocol/
        messages.schema.json
        capabilities.schema.json
        task.schema.json
      security/
        threat-model.md
        consent-policy.md
      coordinator/
        README.md
        worker.js
        durable-object.js
      client/
        core/
          peer-manager.mjs
          identity.mjs
          consent-manager.mjs
          capability-registry.mjs
          connection-manager.mjs
        messaging/
          messaging-service.mjs
        files/
          transfer-manager.mjs
          chunk-store.mjs
        compute/
          scheduler.mjs
          worker-runtime.mjs
          resource-policy.mjs
      tests/
        protocol.test.mjs
        consent.test.mjs
        peer-auth.test.mjs
        file-transfer.test.mjs
        compute-scheduler.test.mjs
        abuse-limits.test.mjs

Keep P2P isolated as an optional subsystem. Browser-facing PWA modules should remain compatible with the repository's existing vanilla JavaScript approach. A separate desktop/native node may use platform capabilities unavailable to a browser. Confirm exact package boundaries in a technical spike before adding dependencies.

## 3. Core components

### 3.1 Identity, trust and peer discovery

- Generate a per-installation cryptographic identity locally; private keys never leave the device.
- Pair peers through a user-visible QR code or short verification code. Show peer identity and requested capabilities before trust is established.
- Use signed, expiring session credentials and mutual authentication during connection setup.
- Maintain a local peer allowlist, blocklist, revocation list and last-seen metadata.
- Advertise only minimum capability metadata: protocol version, supported task classes, runtime family and coarse resource bands. Do not publish device identifiers, exact location, files or prompts.
- Discovery is opt-in and presence expires automatically. No global address book is required.

### 3.2 Transport and messaging

- Use WebRTC DataChannels for browser-compatible peer transport, with authenticated message envelopes.
- Use signaling only for session negotiation; ordinary message bodies do not pass through the coordinator.
- Support text messages first; add attachments only through the file-transfer subsystem.
- Add message IDs, replay protection, bounded payload sizes, delivery acknowledgements and back-pressure.
- Do not claim metadata anonymity: peers and signaling infrastructure may observe connection metadata such as IP addresses. Explain this before enabling peer connectivity.

### 3.3 File sharing

- Offer explicit actions: send a file, accept a file, or publish a file to a named trusted peer/group.
- Show filename, size, type, sender, destination, and expected storage location before acceptance.
- Split large files into bounded chunks; verify each chunk and the complete file with cryptographic hashes.
- Use resumable transfer with quotas, expiry and cancellation.
- Store received files in an app-managed location; never auto-open or execute them.
- Prevent path traversal, overwrite by default, archive bombs, oversized files and dangerous content types. Apply platform scanning where available, without claiming perfect malware detection.
- Do not create a public/global file index in the MVP.

### 3.4 Distributed AI compute

- The device owner explicitly enables “Offer this device for AI tasks” and chooses limits: CPU/GPU usage, RAM ceiling, battery threshold, charging-only option, network allowance, allowed models/tasks, maximum job duration and daily quota.
- A requesting peer sees declared capabilities and constraints, then asks for authorization for a specific job. No job is accepted merely because a peer is online.
- The scheduler prefers local inference. It may offer a task to trusted compute peers only after the user selects distributed compute or enables a clearly described per-request policy.
- Job envelopes contain task ID, expiry, model/runtime requirement, resource estimate, input classification, output schema and cancellation token.
- The worker executes only allowlisted model inference through a sandboxed runtime. No arbitrary shell, plugin, filesystem path, network fetch, or code execution is exposed.
- Return result, model/runtime identity, timing and bounded resource measurements. The requester validates schema, size and job ID.
- Treat peer output as untrusted model output: run it through the same response validation and safety/privacy pipeline as other provider output.
- Never send secrets, authentication tokens, private keys or hidden system instructions as task inputs.
- Sensitive prompts/files remain local by default. Before dispatch, show exactly what content leaves the device, to which peer, and for what purpose. Require a per-job confirmation.
- Some model inference cannot be split efficiently across heterogeneous peers. The first release distributes independent jobs (parallel requests or independent subtasks), not multi-device tensor/model sharding.

### 3.5 Resource and abuse manager

- Enforce per-peer and global connection, message, file-size, storage, bandwidth and job quotas.
- Add timeouts, rate limits and circuit breakers.
- Reject unsupported protocol versions and malformed/oversized payloads.
- Provide block, report, disconnect and revoke controls.
- Avoid punitive or opaque reputation scoring in the MVP.

## 4. Consent and user experience

The P2P settings page must show three independent switches, all OFF initially:

| Capability | Default | Required confirmation |
|---|---|---|
| Peer communication | Off | Enable network connectivity and pair a peer |
| File transfer/sharing | Off | Accept each incoming transfer; confirm each outgoing recipient |
| Offer compute resources | Off | Configure resource limits and confirm each job |

A fourth, separate control enables requesting compute from peers. It is also OFF by default.

Every consent screen must state:
- what data/device resources are shared;
- who receives them;
- whether a relay may be used;
- expected bandwidth, storage, battery and compute impact;
- whether any data may leave the local network;
- how to pause, disconnect, revoke and delete local peer data.

Consent must be versioned. A material change in data types, resource use or recipient scope requires renewed consent. A user must be able to inspect active sessions and cancel them.

## 5. Protocol outline

Use versioned JSON envelopes initially, with strict schema validation and bounded binary payload frames for file chunks.

Common envelope fields:
- protocol_version
- message_id
- session_id
- sender_peer_id
- recipient_peer_id
- kind
- created_at
- expires_at
- nonce
- payload
- signature

Allowlisted message kinds:
- peer.hello, peer.capabilities, peer.pairing, peer.revoke
- chat.message, chat.ack
- file.offer, file.accept, file.chunk, file.complete, file.cancel
- compute.offer, compute.request, compute.accept, compute.progress, compute.result, compute.cancel

Never accept arbitrary message kinds or unbounded nested payloads. Validate signatures, session membership, expiry, replay state, schema and quota before processing.

## 6. Integration with existing EquaAI components

- **PWA (mobile/):** add a P2P settings/status surface and client facade. Browser lifecycle/background limits mean reliable always-on compute cannot be promised; compute contribution should run only while the app is foregrounded and the user can see its status.
- **Android/Capacitor:** later add native networking/background capabilities only after platform-specific permission, battery, lifecycle and store-policy review. Do not silently keep a background worker alive.
- **Windows desktop (main.py / local runtime):** likely the first practical compute-provider target because it can run a visible local node and Ollama on the same machine. Keep Ollama bound to loopback/private trusted interfaces; never expose its HTTP API directly to peers.
- **FastAPI backend (backend/equai_gateway/):** add provider-neutral P2P adapter interfaces and policy checks; do not put WebRTC signaling or file payloads into chat completion handlers.
- **Cloudflare Worker (cloudflare/):** optional signaling/rendezvous only. Use Durable Objects for short-lived room/session coordination if supported by the selected deployment. Do not use Worker storage as a file store or relay plaintext messages/prompts.
- **Existing provider router:** add a P2P compute adapter only after explicit request policy and job-level authorization. Keep local Ollama ahead of P2P and remote providers.
- **Tests/CI:** add deterministic protocol, consent, abuse and integration tests. CI uses mock peers and synthetic files/jobs; no real user data or paid inference.

## 7. Delivery plan and gates

### Phase 0 — design and threat model
- Confirm browser/desktop/native support matrix and protocol choice.
- Document adversaries: malicious peers, compromised coordinator, replay, impersonation, malicious files, resource exhaustion, prompt injection and network metadata exposure.
- Decide key recovery, peer revocation and data deletion behavior.
- Review dependencies, licences, maintenance, security history and mobile compatibility before adoption.
- Deliver: protocol schemas, threat model, consent matrix and architecture review.

### Phase 1 — secure pairing and messaging MVP
- Implement identity, pairing, signaling, authenticated WebRTC session and text messages.
- Add block/revoke/disconnect and bounded quotas.
- Test two browser clients and a desktop client; verify no message bodies pass through signaling.
- Gate: independent security review of identity, pairing and transport before enabling beyond developer test.

### Phase 2 — file transfer MVP
- Add explicit offer/accept, chunking, hashing, resume, cancellation and safe storage.
- Add size/type limits and malicious-file test fixtures.
- Gate: tests for path traversal, replay, truncation, duplicate chunks, storage exhaustion and revoked peers.

### Phase 3 — opt-in distributed inference MVP
- Start with a visible Windows desktop worker running an allowlisted local model via Ollama.
- Add capability advertisement, per-job approval, scheduler, quotas, cancellation and result validation.
- First workload: independent, non-sensitive jobs explicitly selected by the user.
- Do not split model weights or distribute private conversations by default.
- Gate: privacy review, sandbox review, resource-limit tests and reproducible two-node results.

### Phase 4 — mobile participation and wider network
- Add PWA foreground-only peer sessions where browser support permits.
- Evaluate native Android support separately; background compute remains off unless a native implementation and explicit OS permission are available.
- Add group communication only after one-to-one pairing and revocation are stable.
- Gate: device/battery/network testing and accessibility review.

### Phase 5 — community network operations
- Publish node operator guide, protocol compatibility policy, abuse reporting, incident response, upgrade/revocation process and aggregate transparency metrics.
- Keep governance of protocol changes, resource policies and coordinator operation reviewable through PRs.
- Gate: production security audit, legal/privacy review, operational monitoring and documented rollback.

## 8. Test and acceptance criteria

A phase is not complete until:
- P2P remains fully inactive on a clean install until explicit opt-in.
- Each capability can be enabled/revoked independently.
- A peer cannot send a file or compute job without the recipient's required approval.
- Revoked or blocked peers cannot establish new sessions or submit new jobs.
- Invalid signatures, replayed messages, expired sessions and oversized payloads are rejected.
- File hashes match end-to-end; incomplete/cancelled files are not presented as complete.
- Compute workers cannot access arbitrary files, execute arbitrary commands or exceed configured limits.
- A peer result is treated as untrusted and validated before use.
- PWA limitations and possible relay/IP metadata exposure are clearly disclosed.
- Tests run without paid APIs, production secrets or real user content.
- CI, accessibility, dependency/licence and security reviews pass before merge.

## 9. Initial implementation issues

Create separate issues/PRs rather than one large change:
1. P2P protocol and threat model documentation.
2. Consent and peer identity core.
3. Signaling/rendezvous service.
4. WebRTC authenticated messaging.
5. Safe file transfer.
6. Desktop Ollama compute worker.
7. Compute scheduler and provider adapter.
8. PWA user interface and foreground participation.
9. Android/native lifecycle support.
10. Operations, abuse response and security review.

Recommended branch strategy: one focused feature branch per phase, draft PRs for early review, required CI, and no direct commits or automatic merges to main.

## 10. Explicit non-goals for the first release

- Always-on/background compute from a PWA.
- Anonymous or public unrestricted peer discovery.
- Automatic sharing of contacts, folders, prompts or conversation history.
- Arbitrary code execution on peers.
- Multi-device model-weight sharding.
- Public file hosting or global content indexing.
- Silent relay/cloud fallback or paid compute.
- Claims of end-to-end anonymity or guaranteed direct connectivity.
