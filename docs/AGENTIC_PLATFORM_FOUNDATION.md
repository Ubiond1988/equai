# EquaAI Agentic Platform — safe foundation (AP-00 to AP-03)

**Status:** isolated development foundation. It is not a production agent runtime and is not connected to chat, provider routing, or external tools.

## Delivered in this change

- **Contracts (AP-00):** typed principals, action requests, risk and data classes, run states, deterministic action digests, and bounded JSON payload validation.
- **Identity and policy primitives (AP-01):** deny-by-default exact capability matching, workspace binding, inactive-principal rejection, secret-classified data rejection, and separate per-action remote-consent and paid-budget gates.
- **Audit and run control (AP-02):** explicit run lifecycle, cancellation, local SQLite audit records, an append-only SQL guard, and a verifiable SHA-256 hash chain. Audit events contain identifiers, outcomes and payload digests, never raw prompts or action payloads.
- **Human approval (AP-03):** short-lived, single-use approvals bound to the exact workspace and action digest. A changed action, different principal, expired ticket or reused ticket is rejected. There is no approval-by-timeout.

## Deliberate boundaries

1. No model can construct a trusted Principal. The object must be created by an upstream authentication and authorization boundary; that identity service is not delivered here.
2. Capability grants are exact strings such as documents:read; wildcards and implicit role grants are unsupported.
3. The run registry models state only. It does not invoke tools, schedule model work, execute code, or connect to MCP/A2A.
4. Approvals are in memory and disappear on process restart. The registry is also in memory. Do not treat either as durable workflow storage.
5. The audit database is local SQLite. SQL triggers guard against ordinary mutation and the hash chain detects accidental/simple tampering, but an administrator who can replace the database or schema can defeat it. It is not WORM storage or an external trust anchor.
6. SQLite audit storage is not encrypted at rest. Do not log prompts, credentials, personal records or secret payloads. The current contract rejects secret-classified action data but does not detect secrets hidden inside other classifications.
7. A consent reference is a binding supplied by the caller, not proof by itself. A future consent service must verify its issuer, user, scope, action, time and revocation state.
8. The paid_opt_in and budget arguments are policy inputs for one evaluation; no billing or provider call is made here.

## Tests

The offline suite in backend/tests/test_agentic_foundation.py covers capability denial, workspace isolation, secret-data rejection, separate remote/paid gates, payload bounds, action-digest changes, exact/single-use/expiry-bound approvals, audit-chain integrity, append-only SQL guards, read-only and mutating run transitions, cancellation, and policy denial.

Run from the repository root:

    python -m pytest backend/tests/test_agentic_foundation.py -q

## Next gates before any runtime integration

- Deliver an actual authentication/tenant boundary and derive principals server-side.
- Persist and revoke approvals safely; bind approval to a user-visible exact action preview.
- Define retention, encryption-at-rest, backup and tamper-evidence strategy for audit data.
- Integrate policy enforcement at both gateway ingress and tool execution boundary.
- Start with read-only tools and synthetic data; add writes only after security review and user testing.
- Add cancellation propagation, idempotency, deadlines, resource budgets and adversarial tests before introducing an Agent Core.
- Do not merge or deploy this branch without the project owner's explicit approval.
