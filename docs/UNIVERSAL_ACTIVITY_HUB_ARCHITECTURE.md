# EquaAI Universal Activity Hub — product and cross-platform architecture

Status: product direction and architecture proposal. This document defines the intended product shape; it does not claim that every workspace, connector, device adapter, or automation described below is already implemented.

## 1. Product decision

**EquaAI is not just a chat interface or a single AI model. It is a universal activity hub that lets people choose a task, open the right workspace or tool, use AI when useful, and connect the devices and services they authorize.**

Conversation remains an important entry point, but it is only one activity. A person should be able to open EquaAI to create something, complete a task, manage a project, research a topic, communicate in an accessible format, automate a routine, or work with another device — without having to frame everything as a question to a chatbot.

The hub is the product's front door and task directory. It must not be reduced to a grid of external website links. Built-in workspaces, local tools, real API/native integrations, account-linked connectors, and external handoffs must be clearly distinguished.

### Experience promise

1. **Start from the user's goal, not from a model.** Examples: create a presentation, transcribe a recording, translate a document, organise research, edit an image, automate a repetitive task, connect a sensor, or build a project.
2. **Choose the best eligible tool.** EquaAI may use a deterministic local tool, a local AI model, a consented connector, a native device capability, or an external handoff. AI is not required for every operation.
3. **Keep the user in control.** Show where the operation runs, what it can access, whether an account is needed, what it costs or consumes, and how to stop or revoke access.
4. **Create usable results.** Save or export artifacts in open, portable formats where possible; let users continue editing, reuse, share or hand off the work.
5. **Follow the user across devices.** A workspace and its action definitions should be portable even when some capabilities differ by operating system or hardware.

## 2. What the Hub contains

The first navigation level should be activity-oriented. Categories can be filtered, searched, favourited and progressively revealed according to platform support and user needs.

| Area | What people can do | Example results |
|---|---|---|
| Create | Generate/edit images, graphics, audio, voice, video, documents, presentations, spreadsheets and code | PNG/SVG, audio/video files, PDF, DOCX, PPTX, XLSX, source projects |
| Work and organise | Manage projects, notes, tasks, files, schedules, checklists and reusable workflows | Project spaces, task boards, plans, reports and exports |
| Research and learn | Search the web, compare sources, work with papers and user-provided documents, build knowledge collections | Source-backed briefings, bibliographies, notebooks and study materials |
| Communicate and accessibility | Translate, transcribe, speak, caption, summarise and support accessible communication formats | Text, transcripts, captions, audio and accessible documents |
| Build and develop | Edit code, inspect repositories, run tests, prepare releases and manage development workflows | Code changes, test reports, pull requests and packages |
| Automate | Compose user-approved actions and recurring workflows | Local routines, scheduled tasks and connected-app workflows |
| Connect devices | Discover compatible peripherals, pair authorised devices, inspect capability status and use approved controls | Device sessions, sensor readings, local transfers and IoT actions |
| Connect AI and services | Use local models, approved APIs, account-linked services or external workspaces | AI-assisted tasks, linked resources and provider-generated artifacts |
| Network and collaborate | Use direct peer sessions, file transfer, local gateways and — in later phases — approved mesh/IoT/community resources | Shared workspaces, peer transfers and device/network sessions |

The Hub should include a **Continue working** area for recent workspaces and a **My tools** area for favourites and connected services. These are navigation conveniences, not separate execution engines.

## 3. User-facing interaction model

A workspace is a focused environment for a goal. It can contain inputs, files, settings, an optional AI copilot, a task history, and outputs. The chat is available inside a workspace where it adds value, but it must not replace the workspace controls.

A common flow is:

1. Select an activity or describe the goal in natural language.
2. EquaAI proposes a suitable workflow and shows any important limitations.
3. The user chooses local, account-linked, remote or external execution where alternatives exist.
4. EquaAI requests only the permissions and credentials needed for that operation.
5. The task runs with visible progress, cancellation and resource/cost indicators.
6. Results appear in the workspace with options to edit, export, save locally, or continue in another tool.
7. The user can revoke the connector or device session without losing unrelated local work.

The main app should offer both a goal-oriented launcher and direct access to the traditional chat. Users who only want to talk to EquaAI should not be forced through the Hub; users who want to do other things should not be forced to chat first.

## 4. Capability and action model

Use a provider-neutral, platform-neutral **Capability Registry**. A capability describes something the system can do; a connector or adapter is one possible way to do it. Multiple implementations may provide the same capability, for example local transcription, a verified API transcription service, or an external transcription workspace.

A capability manifest should include at least:

- stable capability ID, version, name, category and description;
- task types, accepted input types, output types and schema versions;
- execution class: deterministic local tool, local model, private-LAN service, remote API, native device API, peer/network adapter, or external handoff;
- supported platforms, minimum OS/runtime versions and hardware requirements;
- authentication type and requested scopes;
- permission needs, consent duration, stop/revoke path and lifecycle behavior;
- resource envelope: CPU, memory, storage, battery, network, time and concurrency;
- cost class: local/no API fee, verified limited-free quota, paid metered, subscription-entitled, external-only or unknown;
- privacy: data sent, execution location, retention, training use, region, logging and deletion behavior;
- availability state: available, unsupported, needs permission, needs account, needs configuration, quota exhausted, disabled, degraded or deprecated;
- fallback implementations and the reason a fallback is eligible;
- ownership, provenance, source/terms links, last verification and health status.

Example manifest (illustrative, not a live integration):

```json
{
  "id": "media.transcription",
  "version": "1.0",
  "category": "communicate",
  "inputs": ["audio/*"],
  "outputs": ["text/plain", "text/vtt"],
  "execution": ["local-runtime", "account-linked-api"],
  "platforms": ["android", "windows", "linux", "macos", "web"],
  "auth": "optional-per-connector",
  "permissions": ["user-selects-audio-file"],
  "resourceBudget": {
    "network": "none-for-local",
    "memory": "model-dependent",
    "battery": "adaptive"
  },
  "consent": {
    "scope": "single-task",
    "revocable": true
  },
  "availability": "runtime-dependent"
}
```

A registry entry is not proof of implementation. The UI must label each action as **Built in**, **Local integration**, **Connected API**, **Native device**, **External handoff**, **Planned** or **Unavailable on this device**. Never present a website link as if EquaAI controls that service.

## 5. Task dispatcher and execution policy

The dispatcher selects an eligible implementation for a requested task. It should not always send a prompt to an LLM.

Priority rules:

1. Use a deterministic built-in tool when it fully solves the task (for example file conversion, calculation, formatting or a local search index).
2. Prefer local AI/runtime when it is capable and within the device's resource budget.
3. Use a private LAN or paired trusted device only when the user has authorised that path.
4. Use a remote connector only if that specific provider, operation, data class and budget are eligible and consent is present.
5. Offer an external handoff when no supported API/integration exists; clearly explain that the user is leaving EquaAI's controlled execution path.
6. If no eligible route exists, explain why and offer a safe alternative. Never silently upgrade to a paid service or route private data to another provider.

The dispatcher should consider task quality, output format, language, accessibility, latency, device capability, thermal/battery state, network availability, quota, cost and privacy. Users must be able to override the suggested route when more than one eligible route exists.

## 6. Workspaces, artifacts and portability

Workspaces should separate the user's work from the model/provider used to produce it.

- Workspace metadata records the goal, chosen tools, configuration, permissions and task state; it should not store secrets in project files.
- Inputs are referenced with explicit ownership and access boundaries. A file selected from the device remains local unless the user approves an upload or transfer.
- Outputs become reusable artifacts with media type, size, provenance, creation method and edit/export options.
- Preserve original files. Use versioned outputs and avoid destructive overwrite by default.
- Prefer open formats and export paths. The user must be able to retrieve their work without remaining subscribed to a provider.
- Sync is optional. Local-only workspaces must work without account registration; cross-device sync requires a separately explained identity and storage choice.

A workspace may include outputs made by several providers, but each output should record its actual execution path. Do not imply that EquaAI generated an asset when it was created by a linked external service.

## 7. Identity, authentication and partial access

Authentication must be pluggable and optional where the feature allows it.

| Access mode | Intended use | Boundary |
|---|---|---|
| Anonymous / local-only | Chat with local runtime, open local tools, create local workspaces | No remote account or cross-device sync; local data is controlled by the app/device |
| Optional EquaAI account | Sync, backup, shared workspaces, user quotas and device list | Ask only when the user enables an account-dependent feature |
| OS identity | Use Android, Apple, Windows or desktop secure identity services when supported | OS confirmation does not grant EquaAI unrelated application permissions |
| OAuth account link | Connect Google, Microsoft, GitHub, Canva or another supported service | Request narrow scopes; display account and scopes; allow disconnect/revoke |
| User API key | Bring-your-own-key integrations | Store in platform secure storage or a protected backend vault; never embed in a public PWA/APK bundle or repository |
| External handoff | Open an official web/app workspace | EquaAI does not claim access to the external account or its private content |

Use capability-specific access grants. Suggested levels:

- **Discover:** show that a feature/device exists; no private data access.
- **Read once:** one user-approved read, such as a sensor sample or selected file.
- **Act once:** one bounded action, such as export, print, send or torch test.
- **Session:** temporary use while a visible session is active, with a stop control and lifecycle timeout.
- **Recurring:** scheduled/background access only when the OS permits it and the user explicitly configures it.
- **Remote control:** separately authenticated, device-specific and restricted to an allowlist of commands; require a fresh confirmation for sensitive or destructive operations.

A grant to one capability must not grant an entire device, account or service. Permission denial must not disable unrelated features. A revoked/expired token or changed OS permission returns the capability to a limited state; it must not trigger repeated permission prompts.

## 8. Cross-platform device ecosystem

Define shared contracts, not one universal native implementation. Each operating system has different APIs, permission models, background limits, hardware access and distribution rules.

| Target | Adapter strategy | Initial role |
|---|---|---|
| Web / PWA | Browser APIs, secure-context checks and user-activated permission flows | Broad baseline, works without native installation |
| Android | Capacitor/native Kotlin or Java plugins and Android system APIs | Sensors, camera, audio, biometric prompt, supported Bluetooth/NFC and foreground device sessions |
| iOS / iPadOS | Capacitor/Swift plugins and approved Apple frameworks | Supported sensors, camera, audio, files, identity and accessory protocols; apply Apple's entitlements and permission rules |
| Windows | Desktop companion/native adapter, Windows APIs and local Gateway | Local models, files, peripherals, automation and LAN access |
| Linux | Desktop/service adapter with D-Bus, udev and supported system interfaces | Local models, files, peripherals, LAN and optional gateways |
| macOS | Desktop companion/Swift or supported cross-platform runtime | Local models, files, approved automation and peripherals |
| IoT / embedded | Small agent or gateway using standard protocols and provisioned credentials | MQTT, HTTPS, CoAP, Thread border-router or LoRaWAN bridge where the hardware/network supports them |

Platform adapters report a common semantic capability profile, such as `sensor.accelerometer.read-once` or `display.capture.user-approved`. The app should not expose raw platform API names as the product's only contract.

The registry must distinguish:
- API exists in the browser/runtime;
- the OS reports hardware support;
- the user has granted permission;
- the action works on this device/firmware;
- the action was tested on this exact platform version.

These states are different. Do not advertise a feature as working merely because its API symbol exists.

### Device interoperability

A user's device list may include phones, tablets, PCs, wearables, cameras, audio devices, sensors, local servers and IoT gateways. Pairing is explicit and identity-based. Capabilities are advertised with coarse metadata and are scoped to a paired device/session.

For device-to-device workflows:
- Prefer local network or direct transport when practical.
- Show the connection path (direct, LAN, relay, cloud or external network).
- Require separate grants for discovery, messaging, file sharing, sensor access, relay and compute contribution.
- Use mutually authenticated sessions, expiring keys, quotas, protocol versioning and revocation.
- Never expose arbitrary shell, filesystem browsing, hidden microphone/camera access or unrestricted remote control.
- Support "forget device", "pause", "disconnect" and "revoke all grants" from one place.

## 9. Integration types and honesty rules

Every connector must be classified:

1. **Built-in capability:** code shipped and operated by EquaAI.
2. **Local runtime:** a model/tool runs on the user's device or private network.
3. **Native API connector:** EquaAI calls a documented provider API.
4. **Account-linked connector:** OAuth or restricted credentials grant specific data/action scopes.
5. **External handoff:** EquaAI opens the official external service; the user works there.
6. **Device adapter:** an OS/hardware API is accessed through a platform bridge.
7. **Community/plugin extension:** an independently versioned extension with manifest, permission review, sandbox and provenance.

A provider's free consumer plan is not a free API entitlement. Paid or uncertain connectors remain disabled from automatic routing. OAuth scopes, API costs, usage quotas, retention and terms must be displayed before connection or upload.

Do not scrape signed-in websites, reuse user cookies, automate a consumer UI without permission, or store provider secrets in frontend files. External browser handoff is an acceptable fallback; presenting it as a native integration is not.

## 10. Security, privacy and resource governance

- Default to local processing and local storage.
- No account is required for basic local functionality.
- Permissions are requested just in time and separately per capability.
- Remote processing and file transfer require data-specific informed consent.
- All actions have defined input/output schemas, size limits, timeout, cancellation and error handling.
- Plug-ins run with least privilege; no arbitrary code execution in the main app process.
- Secrets are stored in OS key stores or a protected backend vault. Never write secrets to logs, project exports or prompt history.
- Remote control uses allowlisted commands and a visible foreground session. Destructive actions require a second confirmation.
- Device resource policies adapt to battery, charging, low-memory state and thermal severity; stress work is bounded and cancellable.
- Show per-task local/cloud status, approximate compute use, network transfer and provider cost/quota when known.
- Keep audit events about connector use and permission changes without logging private prompts, file contents, keys or raw sensor streams.
- Users can export their work and revoke a connector/device without deleting unrelated workspaces.

## 11. Mapping to the current repository

This architecture builds on, but does not replace, existing EquaAI work:

- `docs/AI_ECOSYSTEM_INTEGRATION.md`: AI model/provider and productivity-service connector strategy.
- `docs/DEVICE_CAPABILITIES.md`: browser and Android capability inventory, permissions and lifecycle boundaries.
- `docs/NETWORK_FABRIC_ARCHITECTURE.md`: P2P, star, mesh, IoT and LPWAN network abstractions.
- `docs/P2P_ARCHITECTURE_AND_INTEGRATION_PLAN.md`: peer identity, messaging, files and future distributed inference.
- `docs/UNIVERSAL_AI_GATEWAY.md`: provider-neutral local-first AI request routing.
- `mobile/device-hub.mjs`: current PWA hardware/media Hub.
- `mobile/project-manager.js`: current development Project Manager.
- `backend/equai_gateway/`: local-first chat Gateway foundation.

The current device Hub is one subsystem inside the future Universal Activity Hub; it is not the full product. The AI connector catalogue is another subsystem. The task/workspace layer must connect these capabilities into coherent activities without coupling the user to a single provider, OS or model.

## 12. Delivery roadmap

### Phase A — product shell and registry
- Establish the Hub navigation: Create, Work, Research, Communicate, Build, Automate, Connect.
- Add a versioned action/capability manifest and distinguish live, limited, external, planned and unavailable functions.
- Map existing modules to these categories. Avoid implementing duplicate features.

### Phase B — workspaces and artifacts
- Build workspace lifecycle, recent work, local project storage and artifact registry.
- Add export/import for common open formats and explicit data provenance.
- Make the AI copilot optional within each workspace.

### Phase C — connector/auth foundation
- Add optional account identity, OAuth state/scopes, local secure storage and backend secret vault contracts.
- Add connector status, connect/disconnect, quota/cost disclosure and revocation UI.
- Integrate one real connector at a time with tests and official API terms.

### Phase D — cross-platform adapters
- Formalise the capability profile and native adapter contract.
- Complete and validate Android adapter on real devices.
- Add iOS, Windows, Linux and macOS adapters as separate, independently tested workstreams.
- Keep unsupported functions visibly unavailable rather than emulated misleadingly.

### Phase E — connected devices and automation
- Device pairing and trusted-device registry.
- MQTT/IoT and local gateway adapters, then selected P2P/file workflows.
- User-authored automation with schedules, resource budgets, approvals, logs and revocation.
- Mesh, LPWAN and community compute only after threat modelling and compatible hardware/network tests.

### Phase F — integrated activity experience
- Each activity offers the tools, models, connected accounts, local devices and outputs relevant to its task.
- Add search, favourites, accessibility layouts and a consistent task/progress/result experience.
- Validate end-to-end flows with people who do not want to use chat as their primary interface.

## 13. Acceptance criteria

The Universal Activity Hub is not considered delivered until:

1. A user can launch useful built-in activities without starting a chat.
2. At least one activity in each delivered category produces a usable output or completes a real action.
3. The UI accurately distinguishes native, local, API-linked, external, planned and unavailable functions.
4. A task can be run locally without account registration where technically possible.
5. Account links and permissions are scoped, visible, revocable and tested for denial/expiry.
6. The same workspace/action contract can work across at least two OS families, with unsupported functions gracefully hidden or explained.
7. A task can be cancelled and its outputs exported without being trapped in one provider.
8. No paid call, cloud upload, background sensor session or remote device action occurs without the applicable explicit user approval.
9. Automated contract tests, security tests, accessibility checks and real-device acceptance tests pass for each released adapter.

## 14. Explicit non-goals

The Hub does not promise that every third-party AI tool has an API, that every phone exposes all sensors, or that every OS permits arbitrary control. It does not attempt to bypass permissions, scrape external services, impersonate the user, install software silently, or offer unrestricted remote access. The goal is broad interoperability through supported interfaces and informed user control — not bypassing platform boundaries.
