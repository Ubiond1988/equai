"""In-memory run lifecycle; deliberately does not execute tools or agents."""
from __future__ import annotations

import secrets
import threading
from dataclasses import dataclass

from .approvals import ApprovalAuthority
from .audit import AuditLog
from .contracts import ActionRequest, ActionRisk, Principal, RunState
from .policy import PolicyDecision


class RunStateError(RuntimeError):
    """Raised for an invalid or unauthorized run transition."""


@dataclass(slots=True)
class RunRecord:
    run_id: str
    actor_id: str
    workspace_id: str
    action: ActionRequest
    state: RunState = RunState.PROPOSED
    failure_code: str | None = None


class RunRegistry:
    """Manage bounded run states with explicit approval and audit evidence."""

    _TERMINAL = frozenset({RunState.SUCCEEDED, RunState.FAILED, RunState.DENIED, RunState.CANCELLED})

    def __init__(self, audit_log: AuditLog) -> None:
        if not isinstance(audit_log, AuditLog):
            raise ValueError("an AuditLog instance is required")
        self._audit = audit_log
        self._runs: dict[str, RunRecord] = {}
        self._lock = threading.RLock()

    def propose(self, principal: Principal, action: ActionRequest) -> RunRecord:
        if not isinstance(principal, Principal) or not principal.active:
            raise RunStateError("A verified active principal is required.")
        if principal.workspace_id != action.workspace_id:
            raise RunStateError("The action workspace does not match the principal workspace.")
        with self._lock:
            run_id = secrets.token_urlsafe(18)
            record = RunRecord(run_id, principal.subject_id, principal.workspace_id, action)
            self._runs[run_id] = record
            self._record(record, "run.proposed", "proposed")
            return record

    def validate(self, run_id: str, decision: PolicyDecision) -> RunRecord:
        with self._lock:
            record = self._get(run_id)
            self._expect(record, RunState.PROPOSED)
            if not isinstance(decision, PolicyDecision) or decision.required_capability != record.action.required_capability:
                raise RunStateError("A policy decision for this exact action is required.")
            if not decision.allowed:
                record.state = RunState.DENIED
                self._record(record, "run.denied", "policy_denied")
            elif record.action.risk is not ActionRisk.READ_ONLY or decision.requires_human_approval:
                record.state = RunState.WAITING_APPROVAL
                self._record(record, "run.waiting_approval", "human_approval_required")
            else:
                record.state = RunState.READY
                self._record(record, "run.validated", "ready_read_only")
            return self.get(run_id)

    def approve(
        self,
        run_id: str,
        ticket_id: str,
        *,
        principal: Principal,
        authority: ApprovalAuthority,
    ) -> RunRecord:
        with self._lock:
            record = self._get(run_id)
            self._expect(record, RunState.WAITING_APPROVAL)
            if (not isinstance(principal, Principal) or not principal.active
                    or principal.subject_id != record.actor_id
                    or principal.workspace_id != record.workspace_id):
                raise RunStateError("Approval belongs to a different principal or workspace.")
            try:
                authority.consume(ticket_id, principal=principal, action=record.action)
            except Exception as exc:
                raise RunStateError("A valid, exact, single-use approval is required.") from exc
            record.state = RunState.APPROVED
            self._record(record, "run.approved", "human_approved")
            return self.get(run_id)

    def start(self, run_id: str) -> RunRecord:
        with self._lock:
            record = self._get(run_id)
            if record.state not in {RunState.READY, RunState.APPROVED}:
                raise RunStateError("Only a validated read-only run or human-approved run can start.")
            record.state = RunState.RUNNING
            self._record(record, "run.started", "started")
            return self.get(run_id)

    def succeed(self, run_id: str) -> RunRecord:
        return self._finish(run_id, RunState.SUCCEEDED, "run.succeeded", "succeeded", None)

    def fail(self, run_id: str, *, failure_code: str = "execution_failed") -> RunRecord:
        if not failure_code or len(failure_code) > 128:
            raise ValueError("failure_code must be a non-empty code of at most 128 characters")
        return self._finish(run_id, RunState.FAILED, "run.failed", failure_code, failure_code)

    def cancel(self, run_id: str) -> RunRecord:
        with self._lock:
            record = self._get(run_id)
            if record.state in self._TERMINAL:
                raise RunStateError("A terminal run cannot be cancelled again.")
            record.state = RunState.CANCELLED
            self._record(record, "run.cancelled", "cancelled")
            return self.get(run_id)

    def get(self, run_id: str) -> RunRecord:
        with self._lock:
            record = self._get(run_id)
            return RunRecord(
                run_id=record.run_id, actor_id=record.actor_id, workspace_id=record.workspace_id,
                action=record.action, state=record.state, failure_code=record.failure_code,
            )

    def _finish(self, run_id: str, state: RunState, event_type: str, outcome: str, failure_code: str | None) -> RunRecord:
        with self._lock:
            record = self._get(run_id)
            self._expect(record, RunState.RUNNING)
            record.state = state
            record.failure_code = failure_code
            self._record(record, event_type, outcome)
            return self.get(run_id)

    def _record(self, record: RunRecord, event_type: str, outcome: str) -> None:
        self._audit.append(
            event_type=event_type,
            actor_id=record.actor_id,
            workspace_id=record.workspace_id,
            run_id=record.run_id,
            outcome=outcome,
            payload_digest=record.action.digest,
        )

    def _get(self, run_id: str) -> RunRecord:
        record = self._runs.get(run_id)
        if record is None:
            raise RunStateError("Run not found.")
        return record

    @staticmethod
    def _expect(record: RunRecord, state: RunState) -> None:
        if record.state is not state:
            raise RunStateError(f"Run transition is not allowed from {record.state.value}.")
