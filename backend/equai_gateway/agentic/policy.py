"""Deny-by-default capability and risk policy for agent actions."""
from __future__ import annotations

from dataclasses import dataclass

from .contracts import ActionRequest, ActionRisk, DataClassification, Principal


@dataclass(frozen=True, slots=True)
class PolicyDecision:
    allowed: bool
    requires_human_approval: bool
    reason: str
    required_capability: str


class PolicyEngine:
    """Evaluate one action against a trusted principal and explicit consents.

    This is a local policy primitive, not a user-authentication mechanism.
    Capability grants must come from a separately verified authorization
    source. No wildcard or implicit role-based grants are supported.
    """

    _APPROVAL_RISKS = frozenset(risk for risk in ActionRisk if risk is not ActionRisk.READ_ONLY)

    def evaluate(
        self,
        principal: Principal,
        action: ActionRequest,
        *,
        paid_opt_in: bool = False,
        max_paid_budget_cents: int = 0,
    ) -> PolicyDecision:
        capability = action.required_capability
        deny = lambda reason: PolicyDecision(False, False, reason, capability)

        if not isinstance(principal, Principal):
            return deny("A verified principal is required.")
        if not principal.active:
            return deny("The principal is inactive or unverified.")
        if principal.workspace_id != action.workspace_id:
            return deny("The action workspace does not match the principal workspace.")
        if capability not in principal.capabilities:
            return deny("The exact tool capability has not been granted.")
        if action.data_classification is DataClassification.SECRET:
            return deny("Secret-classified data is not eligible for agent tool actions.")
        if action.requires_remote_consent and not action.consent_reference:
            return deny("This action requires a consent reference for remote processing.")
        if action.paid:
            if not isinstance(paid_opt_in, bool) or not paid_opt_in:
                return deny("Paid usage requires explicit opt-in for this action.")
            if (
                isinstance(max_paid_budget_cents, bool)
                or not isinstance(max_paid_budget_cents, int)
                or max_paid_budget_cents <= 0
            ):
                return deny("A positive per-action paid budget is required.")

        return PolicyDecision(
            allowed=True,
            requires_human_approval=action.risk in self._APPROVAL_RISKS,
            reason=(
                "Action is within the granted read-only capability."
                if action.risk is ActionRisk.READ_ONLY
                else "Capability is present; explicit human approval is required before execution."
            ),
            required_capability=capability,
        )
