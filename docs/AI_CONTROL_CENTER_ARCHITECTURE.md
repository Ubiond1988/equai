# EquaAI AI Control Center

## Purpose

The AI Control Center is a reusable, project-independent control plane. EquaAI is its first managed application; external projects may connect through documented adapters.

## Design principles

- Free-first and open-source-first, without claiming that free tiers are unlimited.
- Local-first privacy; cloud services are opt-in and must never create charges without explicit approval.
- Provider- and cloud-neutral interfaces; no mandatory dependency on one vendor.
- Modular integrations with explicit licences, versions, permissions and resource requirements.
- Public preview access may be anonymous, with optional free accounts and abuse controls.
- No secrets in browser clients, mobile bundles, source control or public logs.
- AI agents may inspect, diagnose and prepare changes; destructive, costly, security-sensitive or production actions require human approval.
- Every action is auditable and reversible where technically possible.

## Initial components

1. **Control API** — authenticated project, agent, job and integration endpoints.
2. **Orchestrator** — schedules jobs, routes tasks to suitable agents and handles retries/timeouts.
3. **Agent registry** — declares each agent's purpose, supported tools, model requirements and permissions.
4. **Integration registry** — catalogues adapters and their provenance, licence, version, capabilities and risk.
5. **Observability** — structured logs, metrics, traces, health checks and incident records.
6. **Policy engine** — enforces project isolation, quotas, consent, spending limits and approval gates.
7. **Knowledge store** — project-scoped records, decisions and test evidence with retention controls.
8. **Web console** — status, incidents, integrations, approvals and audit history.

## Execution and safety model

- Run untrusted integrations in isolated containers/sandboxes with least privilege and resource limits.
- Do not give agents unrestricted shell, repository write, cloud-admin or production credentials.
- Separate read-only diagnosis from proposed changes and approved execution.
- Require explicit approval for production deployment, merging to protected branches, deleting data, changing access controls, or enabling paid services.
- Apply per-project quotas, rate limits, request-size limits and abuse detection to public preview traffic.
- Keep secrets in server-side secret storage; redact them from logs.
- Record actor, project, timestamp, action, tool, result and approval reference for every privileged operation.

## Integration lifecycle

1. Discover candidate software or model.
2. Verify upstream source, maintainer activity, licence and model/data terms.
3. Review security posture, dependencies, telemetry and network permissions.
4. Test in an isolated environment with synthetic data.
5. Record compatibility, resource use, limitations and test evidence.
6. Require maintainer approval before enabling it in a shared preview or production environment.
7. Pin versions and monitor upstream security advisories; provide rollback/uninstall.

## Portability

Package services as OCI containers where practical. Keep configuration external, use documented HTTP/OpenAPI interfaces, and avoid provider-specific APIs in core domain logic. Support deployment to a compliant cloud, self-hosted server or local development environment.

## Phased implementation

- **Phase 0:** architecture, threat model, integration metadata and API contracts.
- **Phase 1:** read-only health/diagnostics and project registry.
- **Phase 2:** controlled job orchestration and audit log.
- **Phase 3:** sandboxed integration testing and approval workflow.
- **Phase 4:** external project adapters and public developer catalog.
- **Phase 5:** production hardening, independent security review and operational runbooks.

## Current status

This document defines the target architecture. It does not claim that a cloud deployment, autonomous agent execution, public Control Center or third-party integration is already operational.
