# EquaAI Agentic Platform — implementation plan

**Status:** proposed sequencing; no runtime feature is represented as complete by this plan.

## Delivery principles
1. Security and authorization precede autonomy.
2. Start read-only; introduce writes only after policy and approval infrastructure.
3. Keep the single public EquaAI entry point and provider-neutral gateway.
4. Local-first and free-first; paid services remain explicit opt-in.
5. Deliver optional modules independently and measure mobile impact.
6. Each stage ends with tests, review evidence and a draft PR. Merge/deploy requires explicit approval.

## Work packages

| ID | Package | Main outputs | Exit gate |
|---|---|---|---|
| AP-00 | Baseline and contracts | threat model, domain model, API schemas, ADRs | reviewed interfaces and security boundaries |
| AP-01 | Identity and policy | agent principals, capabilities, policy engine, secret handling | authorization and tenant-isolation tests |
| AP-02 | Audit and run control | append-only audit events, run lifecycle, cancellation, emergency stop | traceable actions and revoke tests |
| AP-03 | Workflow approvals | draft/validate/approve/execute/verify state machine | payload-bound approvals and no timeout approval |
| AP-04 | Agent Core | registry, planner, scheduler, hand-off, budgets, retries | deterministic orchestration tests |
| AP-05 | Memory and Context | scoped memory store, provenance, retention, export/delete | cross-tenant and deletion tests |
| AP-06 | Knowledge and Research | ingestion, indexing, retrieval, citations | citation precision and permission tests |
| AP-07 | Evaluation Engine | offline benchmark, adversarial suite, cost/latency telemetry | baseline report and regression gate |
| AP-08 | Media interfaces | image/audio/video/STT/TTS provider adapters | consent, accessibility and data-retention tests |
| AP-09 | Domain modules | office, finance assistance, legal information, learning | human review and domain-specific safety gates |
| AP-10 | Interoperability | MCP tool adapter, A2A agent adapter | identity/policy/audit enforced on every call |
| AP-11 | Edge and IoT | edge gateway, device registry, MQTT/OPC UA/ROS 2 adapters | hardware interlocks and local safety review |
| AP-12 | Community Compute | opt-in node, sandbox, scheduler, quotas, revoke | independent security audit before pilot |

## Suggested milestones

### Milestone A — safe agent foundation
AP-00 through AP-04. Build identity, policy, audit, approvals and a constrained agent runtime. Only read-only tools in the first working demo. No production autonomy.

### Milestone B — durable context and grounded research
AP-05 through AP-07. Add scoped memory, authorized document retrieval, citations and a repeatable evaluation baseline.

### Milestone C — multimodal and practical modules
AP-08 and AP-09. Integrate media capabilities and optional office/finance/legal-information/learning modules, with explicit domain disclaimers and human review.

### Milestone D — open ecosystem and physical infrastructure
AP-10 through AP-12. Add MCP/A2A, edge/IoT and community compute only after security and safety gates are met.

## Initial technical decisions to validate
- Keep the current gateway as ingress; avoid a second public frontend URL.
- Prefer a modular monolith before introducing independently deployed microservices.
- Define typed JSON contracts and version them.
- Use an encrypted persistent store with tenant-aware access checks; select the database only after reviewing existing backend dependencies.
- Keep secrets out of browser bundles, mobile packages and Git.
- Model provider capabilities explicitly; never assume every model supports tools, vision, audio or structured output.
- Treat MCP/A2A endpoints and all external content as untrusted until authenticated and policy-checked.

## Required test matrix
- Unit: policy decisions, capability evaluation, workflow state transitions, memory scopes.
- Integration: gateway-to-agent runtime, storage, provider adapters and tool registry.
- Security: prompt injection, confused deputy, token theft/replay, SSRF, data exfiltration, tenant escape, privilege escalation and resource exhaustion.
- Reliability: cancellation, timeout, retry/idempotency, provider outage and partial failure.
- Accessibility: keyboard-only, screen reader, captions/transcripts, contrast, reduced motion and touch targets.
- Mobile: low-memory Android, intermittent network, battery constraints and optional module loading.
- Governance: audit export, consent revocation, retention expiry and deletion propagation.

## Definition of done for every package
- Documentation and versioned interfaces updated.
- Tests pass and security implications are documented.
- Resource use and remote data flow are visible.
- No paid usage without explicit opt-in.
- No merge or deployment without the project owner's explicit approval.
