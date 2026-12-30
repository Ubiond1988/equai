# EquaAI roadmap

This roadmap distinguishes **existing foundations**, **planned work**, and **production readiness**. A roadmap entry is not evidence that a feature is implemented.

## Phase 0 — stabilize the single entry point
- Restore and verify the public PWA entry point and its relationship to the API gateway.
- Keep one canonical user-facing EquaAI URL; route API requests behind that origin where deployment architecture permits.
- Add smoke tests for the root page, static assets, health, model listing and a real chat request.
- Preserve the existing review rule: changes go through a dedicated branch and PR; no merge or production deployment without explicit approval.

## Phase 1 — desktop foundation
- Complete model-provider handling, streaming, cancellation and robust errors.
- Validate translations, keyboard navigation and screen-reader labels.
- Reproducible Windows packaging and signed releases.

## Phase 2 — mobile and accessibility
- Publish a responsive PWA prototype for phones and tablets.
- Add a basic Unicode Braille preview with clear language/grade limitations.
- Add optional, user-triggered haptic cues with capability detection.
- Design community-reviewed modules for LIS/LIST, Malossi and Lorm.
- Test with Deaf, deafblind, blind, low-vision, motor-disabled and neurodivergent users.
- Define consent, privacy and data-retention rules for any camera, microphone or sensor use.

## Phase 3 — Agentic Platform foundation (architecture and planning)
The detailed proposal is in [Agentic Platform Architecture](docs/AGENTIC_PLATFORM_ARCHITECTURE.md) and [Implementation Plan](docs/AGENTIC_PLATFORM_IMPLEMENTATION_PLAN.md).

1. **Agent Core and multi-agent orchestration:** bounded task planning, specialist agents, tool registry, hand-offs, retries, cancellation and deterministic workflow state.
2. **Persistent Memory and Context Engine:** user/project/workspace scopes, provenance, retention, export, correction and deletion; no cross-user memory leakage.
3. **Agent Identity, permissions, audit and security:** per-agent identity, least privilege, short-lived credentials, scoped capabilities, policy enforcement, tamper-evident audit events and emergency stop.
4. **Human-approved workflows:** draft/preview/approve/execute states; explicit approval for external side effects, financial actions, legal commitments, publication and physical-device control.
5. **Knowledge and Research Engine:** indexed user-authorized sources, retrieval with citations, freshness and provenance, source conflict handling and clear uncertainty.
6. **Vision, Media and Voice:** provider-neutral interfaces for image, video, audio, speech and generation; capability detection, consent, data minimization and accessible fallbacks.
7. **Office, Finance, Legal and Learning modules:** document intake, extraction, reconciliation assistance, contract review, case tracking and personalized learning; professional review for consequential decisions.
8. **Physical AI, IoT and Edge Gateway:** local-first adapters for MQTT, OPC UA and ROS 2; device registry, command allowlists, physical safety interlocks and local emergency stop.
9. **Community Compute and P2P:** opt-in compute nodes, sandboxing, quotas, resource/battery/network limits, encrypted transport, revocation and auditable scheduling.
10. **Evaluation Engine and interoperability:** regression/evaluation suites, groundedness and task-success metrics, cost/latency tracking, MCP tool interoperability and A2A agent collaboration behind policy controls.

### Agentic Platform delivery gates
- Ship the security, identity, permission and audit foundation before enabling autonomous tool execution.
- Begin with read-only tools and synthetic/test data; add writes only behind human approval.
- Keep local inference first and remote providers optional. No paid provider call may happen without explicit user configuration.
- No production claim until tests, threat review, accessibility review and operational monitoring pass.
- Each module must be independently optional and must not make the core PWA heavier by default.

## Phase 4 — native mobile
- Android and iOS apps with platform accessibility APIs.
- Screen-reader and refreshable Braille display interoperability through supported OS APIs.
- Optional offline mode and secure settings synchronization.
- Store publication only after accessibility, privacy and security audits.

## Phase 5 — community infrastructure
- Design opt-in compute nodes with explicit consent and revocation.
- Sandbox jobs, enforce quotas and publish security audits.
- Publish queue policy, energy/cost metrics and abuse protections.

## Phase 6 — cooperative governance
- Evaluate a non-profit or cooperative legal structure in relevant jurisdictions.
- Publish independent financial audits and transparent decision-making.
- Define community-benefit allocation only after legal, tax and governance review.
- Do not promise guaranteed income or equal personal wealth.

Every accessibility and communication feature must be co-designed with affected communities and tested before being described as production-ready. Every agentic capability must remain bounded by explicit permissions, auditability and human oversight appropriate to its risk.
