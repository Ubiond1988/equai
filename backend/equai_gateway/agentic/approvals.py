"""Short-lived, single-use approvals bound to an exact action digest."""
from __future__ import annotations

import secrets
import time
import threading
from dataclasses import dataclass, replace
from enum import Enum

from .contracts import ActionRequest, Principal


class ApprovalError(RuntimeError):
    """Raised when an approval ticket is invalid, stale or already used."""


class ApprovalState(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    CONSUMED = "consumed"
    EXPIRED = "expired"


@dataclass(frozen=True, slots=True)
class ApprovalTicket:
    ticket_id: str
    subject_id: str
    workspace_id: str
    action_digest: str
    issued_at: float
    expires_at: float
    state: ApprovalState = ApprovalState.PENDING
    approver_id: str | None = None


class ApprovalAuthority:
    """In-memory approval authority; restart revokes all outstanding tickets."""

    def __init__(self, *, ttl_seconds: int = 300, clock=time.time) -> None:
        if isinstance(ttl_seconds, bool) or not isinstance(ttl_seconds, int) or not 1 <= ttl_seconds <= 3600:
            raise ValueError("ttl_seconds must be an integer from 1 to 3600")
        self.ttl_seconds = ttl_seconds
        self._clock = clock
        self._tickets: dict[str, ApprovalTicket] = {}
        self._lock = threading.RLock()

    def request(self, principal: Principal, action: ActionRequest) -> ApprovalTicket:
        if not isinstance(principal, Principal) or not principal.active:
            raise ApprovalError("A verified active principal is required.")
        if principal.workspace_id != action.workspace_id:
            raise ApprovalError("The action workspace does not match the principal workspace.")
        now = self._clock()
        ticket = ApprovalTicket(
            ticket_id=secrets.token_urlsafe(24),
            subject_id=principal.subject_id,
            workspace_id=principal.workspace_id,
            action_digest=action.digest,
            issued_at=now,
            expires_at=now + self.ttl_seconds,
        )
        with self._lock:
            self._tickets[ticket.ticket_id] = ticket
        return ticket

    def approve(
        self,
        ticket_id: str,
        *,
        approver_id: str,
        workspace_id: str,
        action: ActionRequest,
    ) -> ApprovalTicket:
        with self._lock:
            ticket = self._get_live_ticket(ticket_id)
            self._assert_binding(ticket, workspace_id=workspace_id, action=action)
            if not approver_id or len(approver_id) > 128:
                raise ApprovalError("A valid human approver identity is required.")
            if ticket.state is not ApprovalState.PENDING:
                raise ApprovalError("Only a pending approval can be approved.")
            updated = replace(ticket, approver_id=approver_id, state=ApprovalState.APPROVED)
            self._tickets[ticket_id] = updated
            return updated

    def consume(
        self,
        ticket_id: str,
        *,
        principal: Principal,
        action: ActionRequest,
    ) -> ApprovalTicket:
        if not isinstance(principal, Principal) or not principal.active:
            raise ApprovalError("A verified active principal is required.")
        with self._lock:
            ticket = self._get_live_ticket(ticket_id)
            self._assert_binding(ticket, workspace_id=principal.workspace_id, action=action)
            if ticket.subject_id != principal.subject_id:
                raise ApprovalError("The approval belongs to a different principal.")
            if ticket.state is not ApprovalState.APPROVED:
                raise ApprovalError("A pending or previously consumed approval cannot be used.")
            updated = replace(ticket, state=ApprovalState.CONSUMED)
            self._tickets[ticket_id] = updated
            return updated

    def reject(
        self,
        ticket_id: str,
        *,
        approver_id: str,
        workspace_id: str,
        action: ActionRequest,
    ) -> ApprovalTicket:
        with self._lock:
            ticket = self._get_live_ticket(ticket_id)
            self._assert_binding(ticket, workspace_id=workspace_id, action=action)
            if not approver_id or len(approver_id) > 128 or ticket.state is not ApprovalState.PENDING:
                raise ApprovalError("Only a pending approval can be rejected by a human approver.")
            updated = replace(ticket, approver_id=approver_id, state=ApprovalState.REJECTED)
            self._tickets[ticket_id] = updated
            return updated

    def get_state(self, ticket_id: str) -> ApprovalState:
        """Return a ticket state without exposing mutable internal ticket data."""
        with self._lock:
            ticket = self._tickets.get(ticket_id)
            if ticket is None:
                raise ApprovalError("Approval ticket not found.")
            if self._clock() >= ticket.expires_at and ticket.state in {ApprovalState.PENDING, ApprovalState.APPROVED}:
                ticket = replace(ticket, state=ApprovalState.EXPIRED)
                self._tickets[ticket_id] = ticket
            return ticket.state

    def _get_live_ticket(self, ticket_id: str) -> ApprovalTicket:
        ticket = self._tickets.get(ticket_id)
        if ticket is None:
            raise ApprovalError("Approval ticket not found.")
        if self._clock() >= ticket.expires_at:
            if ticket.state in {ApprovalState.PENDING, ApprovalState.APPROVED}:
                self._tickets[ticket_id] = replace(ticket, state=ApprovalState.EXPIRED)
            raise ApprovalError("Approval ticket expired; a new approval is required.")
        return ticket

    @staticmethod
    def _assert_binding(ticket: ApprovalTicket, *, workspace_id: str, action: ActionRequest) -> None:
        if ticket.workspace_id != workspace_id or ticket.action_digest != action.digest:
            raise ApprovalError("Approval does not match the exact action and workspace.")
