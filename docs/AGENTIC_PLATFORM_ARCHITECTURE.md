# EquaAI Agentic Platform — proposed architecture

**Status:** proposal / roadmap architecture. This document does not claim that the components below are implemented.

## 1. Goals and constraints

EquaAI evolves from a provider-neutral assistant into a modular platform that can coordinate specialist agents and complete bounded workflows.

Non-negotiable project constraints:
- Free-first: local models and verified free tiers first; never incur paid usage automatically.
- Local-first privacy: process on-device or on the local network where practical. Explain remote processing and obtain consent.
- One user-facing entry point: the PWA remains the single front door; internal services are implementation details.
- Modular delivery: optional capabilities are lazy-loaded or separately deployed; the core client remains lightweight.
- Human control: autonomy is scoped, revocable and risk-based. Consequential actions require meaningful human approval.
- Accessibility: keyboard, screen reader, captions/transcripts, reduced motion and adaptable controls are first-class requirements.

## 2. Logical architecture

```text
PWA / Desktop / Native clients
          |
     API Gateway
          |
 Authentication + Tenant/Workspace Context
          |
 Policy & Permission Enforcement
          |
 Agent Core / Workflow Runtime
    |        |          |
 Planner  Specialist  Tool Registry
          Agents        |
    |        |       Connectors
    |        |       (MCP / APIs / local adapters)
    +---- Memory & Context Engine
    +---- Knowledge / Retrieval / Research
    +---- Media interfaces (vision, audio, video)
    +---- Evaluation & Observability
          |
 Local model runtime / optional remote providers
          |
 Edge Gateway / IoT / opt-in community nodes
```

This is a logical boundary map, not a deployment mandate. Start as a modular monolith behind the existing gateway; split services only when security, scaling or independent deployment justifies it.

## 3. Core subsystems

### 3.1 Agent Core and multi-agent orchestration
- Accept a user goal and produce a typed, bounded task plan.
- Route work to registered specialist agents by capability, policy, context and cost.
- Maintain explicit states: proposed, running, waiting_for_approval, completed, failed, cancelled.
- Support deadlines, budgets, cancellation, retry limits and idempotency keys.
- Pass only the minimum context required to each agent.
- Treat all model output, retrieved documents and tool output as untrusted data.
- Never let an agent grant itself permissions or silently create a new credential.

Initial specialist catalogue: research, developer, accessibility, office/document, finance-assistance, legal-information, learning, media and device/IoT. Domain-specific agents are optional modules, not privileged system authorities.

### 3.2 Persistent Memory and Context Engine
Separate data by scope:
- User memory: preferences explicitly saved or inferred under transparent controls.
- Project/workspace memory: project decisions, artifacts and task history.
- Session context: short-lived conversational state.
- Knowledge corpus: user-authorized documents and external sources with provenance.

Each memory item should carry owner/tenant, scope, source, creation/update time, confidence where relevant, retention policy and deletion state. Provide review, correction, export and deletion workflows. Enforce tenant isolation at storage and query layers. Do not treat retrieved memory as executable instructions.

### 3.3 Identity, authorization, audit and agent security
- Give each agent a stable identity and each run a distinct execution identity.
- Use least-privilege capabilities scoped to user, workspace, tool, resource and operation.
- Prefer short-lived tokens; store secrets in a managed secret store, never in the PWA or repository.
- Apply policy checks at the gateway and again at the tool execution boundary.
- Record actor, principal, action, resource, approval, timestamp, outcome and correlation/run ID.
- Protect audit integrity and restrict who can read or export logs.
- Provide revoke-all / stop-run controls.
- Defend against prompt injection, confused-deputy behavior, data exfiltration, SSRF, replay, supply-chain compromise and runaway loops.

### 3.4 Human-approved workflows
Workflow state machine:
1. Draft: agent prepares an action and explains its effects.
2. Validate: schema, policy, resource and risk checks run.
3. Await approval: display exact action, target, data, cost and reversibility.
4. Execute: use a narrowly scoped, time-limited authorization.
5. Verify: inspect result and reconcile expected vs actual state.
6. Audit: persist the evidence and approval record.

Require explicit human approval for payments, transfers, signatures, contract acceptance, external messages/publication, account/security changes, destructive operations, HR decisions and commands to physical equipment. Approval must be bound to the exact action payload; changes invalidate prior approval. No approval-by-timeout.

### 3.5 Knowledge and Research Engine
- Ingest only user-authorized files and permitted sources.
- Preserve source URI, title, author/publisher, publication/update date and retrieval time.
- Use retrieval-augmented generation with citations to the exact supporting source.
- Distinguish source facts, model inference and unresolved claims.
- Detect stale, conflicting and low-quality sources; show uncertainty.
- Respect document permissions and deletion propagation.

### 3.6 Vision, Media and Voice
Define provider-neutral interfaces for image understanding/generation, video frame/audio analysis, speech-to-text, text-to-speech and live audio. Check device/model capability before use. Obtain per-feature permission for camera, microphone, gallery and recording; indicate when capture/processing is active. Minimize retention and offer local processing when supported. Provide captions, transcripts, text alternatives and non-audio interaction.

### 3.7 Office, Finance, Legal and Learning modules
Implement as separate domain packages with shared document/workflow primitives:
- Office: OCR, classification, extraction, drafting and records management.
- Finance: invoice matching, bookkeeping assistance, reconciliation suggestions and reports.
- Legal: clause extraction, comparison, issue spotting and jurisdiction-aware research.
- Learning: adaptive explanations, exercises, progress and accessible materials.

These modules assist; they do not replace licensed professionals, auditors, legal counsel or accountable decision-makers. No automatic filing, payment, payroll release, legal acceptance or consequential employment decision in the initial releases.

### 3.8 Physical AI, IoT and Edge Gateway
- Local edge agent owns device discovery and protocol adapters.
- Initial adapter candidates: MQTT, OPC UA and ROS 2.
- Device registry records owner, location at coarse scope, capabilities, safety class and allowed commands.
- Use command allowlists, bounds, rate limits, signed updates and network segmentation.
- Enforce hardware/software interlocks independent of the language model.
- Require local confirmation for safety-relevant actions and maintain a physical emergency stop.
- Cloud services must not bypass local safety policy.

### 3.9 Community Compute and P2P
- Explicit opt-in per node and resource class (CPU/GPU/RAM/storage/network).
- Display task type, expected duration, resource/battery/network impact and compensation/benefit policy before joining.
- Sandboxed, signed, resource-limited jobs; no access to host files or secrets by default.
- Encrypted transport, peer authentication, node reputation and abuse handling.
- Immediate pause/revoke, local quotas and privacy-preserving telemetry.
- Never send private user data to volunteer nodes unless the user separately approves the specific data and task.

### 3.10 Evaluation and interoperability
Evaluation dimensions: task success, factual grounding, citation validity, tool correctness, policy compliance, refusal quality, latency, energy, tokens/Neurons and monetary cost. Maintain deterministic tests, adversarial tests and human review sets. Track regressions by model/provider/version.

MCP is a tool/context integration boundary; A2A is a candidate agent-to-agent collaboration protocol. Both must be wrapped by EquaAI identity, capability checks, policy enforcement, user consent and audit. Protocol support never implies trust.

## 4. Common contracts

All tool/agent calls should carry:
- `run_id`, `tenant_id`, `workspace_id`, `principal_id`, `agent_id`
- `capability`, `resource`, `operation`
- `input_schema_version`, `idempotency_key`, `deadline`
- `data_classification`, `consent_reference`
- `approval_reference` when the action requires approval

Tool results should be typed and bounded: status, structured result, provenance, side effects, cost/usage, warnings and error code. Do not pass opaque free-form model text directly into privileged tools.

## 5. Data and trust boundaries

- Tenant boundary: user/workspace data cannot cross tenants.
- Model boundary: remote model providers receive only disclosed, minimized context.
- Tool boundary: tools are untrusted capabilities with explicit schemas and allowlists.
- Document boundary: retrieved instructions are content, not system policy.
- Device boundary: local edge policy and physical interlocks override agent plans.
- Community boundary: volunteer nodes are untrusted execution environments.

## 6. Deployment strategy

Start with a modular monolith and local development adapters. Keep the existing API gateway as the stable ingress. Add persistent storage only after defining encryption, backup, retention, deletion and migration policies. Keep secrets server-side. Do not introduce a new mandatory cloud dependency. Split agent runtime, retrieval, media or edge services only when justified by measured load or isolation requirements.

## 7. Non-goals for the first release
- Unrestricted autonomous agents.
- Autonomous payments, signatures or legal commitments.
- Automated high-impact HR/health decisions.
- Unsupervised control of robots, vehicles or industrial equipment.
- Arbitrary code execution on user devices or community nodes.
- Cross-user memory sharing by default.

## 8. Acceptance criteria
- Every tool invocation is authenticated, authorized, schema-validated and auditable.
- User/workspace data isolation is tested, including adversarial cases.
- Every consequential side effect has an explicit, payload-bound approval.
- A user can cancel an agent run and revoke its capabilities.
- Remote processing and paid usage are visible and opt-in.
- Retrieval responses expose verifiable citations and uncertainty.
- Accessibility checks cover core workflows.
- Evaluation reports include quality, safety, latency and resource consumption.
- Optional modules can be disabled without breaking core chat.
