"""Offline regression tests for the bounded Agentic Platform foundation."""
from __future__ import annotations

import sqlite3
import tempfile
import unittest
from pathlib import Path

from equai_gateway.agentic import (
    ActionRequest, ActionRisk, ApprovalAuthority, ApprovalError, ApprovalState,
    AuditLog, DataClassification, PolicyEngine, Principal, RunRegistry,
    RunState, RunStateError, capability_for,
)


def action(*, risk=ActionRisk.READ_ONLY, payload=None, classification=DataClassification.INTERNAL, **overrides):
    values = {
        "workspace_id": "workspace-a", "tool_id": "documents", "operation": "read",
        "resource": "document-1", "risk": risk, "data_classification": classification,
        "payload": payload or {"section": "summary"},
    }
    values.update(overrides)
    return ActionRequest(**values)


def principal(*, capabilities=None, active=True, workspace_id="workspace-a"):
    return Principal(
        "user-a", workspace_id,
        frozenset({capability_for("documents", "read"), capability_for("documents", "write")} if capabilities is None else capabilities),
        active,
    )


class AgenticPolicyTests(unittest.TestCase):
    def setUp(self):
        self.engine = PolicyEngine()
        self.user = principal()

    def test_exact_read_only_capability_is_allowed_without_approval(self):
        decision = self.engine.evaluate(self.user, action())
        self.assertTrue(decision.allowed)
        self.assertFalse(decision.requires_human_approval)

    def test_mutating_action_requires_human_approval(self):
        decision = self.engine.evaluate(
            self.user, action(risk=ActionRisk.WRITE, operation="write")
        )
        self.assertTrue(decision.allowed)
        self.assertTrue(decision.requires_human_approval)

    def test_missing_capability_is_denied_by_default(self):
        decision = self.engine.evaluate(principal(capabilities=set()), action())
        self.assertFalse(decision.allowed)

    def test_inactive_principal_and_workspace_mismatch_are_denied(self):
        self.assertFalse(self.engine.evaluate(principal(active=False), action()).allowed)
        self.assertFalse(self.engine.evaluate(principal(workspace_id="workspace-b"), action()).allowed)

    def test_secret_data_is_never_allowed(self):
        secret_action = action(classification=DataClassification.SECRET)
        self.assertFalse(self.engine.evaluate(self.user, secret_action).allowed)

    def test_remote_and_paid_usage_require_separate_explicit_gates(self):
        remote_action = action(requires_remote_consent=True)
        self.assertFalse(self.engine.evaluate(self.user, remote_action).allowed)
        paid_action = action(paid=True)
        self.assertFalse(self.engine.evaluate(self.user, paid_action, paid_opt_in=True, max_paid_budget_cents=0).allowed)
        self.assertTrue(self.engine.evaluate(self.user, paid_action, paid_opt_in=True, max_paid_budget_cents=10).allowed)

    def test_payload_must_be_bounded_json(self):
        cyclic = {}
        cyclic["self"] = cyclic
        with self.assertRaises(ValueError):
            action(payload=cyclic)
        with self.assertRaises(ValueError):
            action(payload={"bad": float("nan")})
        with self.assertRaises(ValueError):
            action(payload={"large": "x" * (65 * 1024)})

    def test_action_payload_is_deeply_immutable_after_construction(self):
        source = {"nested": {"items": ["original"]}}
        item = action(payload=source)
        digest = item.digest
        source["nested"]["items"].append("mutated outside")
        self.assertEqual(item.digest, digest)
        with self.assertRaises(TypeError):
            item.payload["nested"]["new"] = True
        with self.assertRaises(TypeError):
            item.payload["nested"]["items"][0] = "mutated inside"

    def test_action_digest_changes_when_payload_or_target_changes(self):
        original = action()
        self.assertNotEqual(original.digest, action(payload={"section": "full"}).digest)
        self.assertNotEqual(original.digest, action(resource="document-2").digest)


class AgenticApprovalTests(unittest.TestCase):
    def test_approval_is_bound_to_exact_action_and_single_use(self):
        user = principal()
        item = action(risk=ActionRisk.WRITE, operation="write")
        authority = ApprovalAuthority(ttl_seconds=60)
        ticket = authority.request(user, item)
        with self.assertRaises(ApprovalError):
            authority.approve(ticket.ticket_id, approver_id="user-a", workspace_id="workspace-a", action=action(risk=ActionRisk.WRITE, operation="write", payload={"different": True}))
        authority.approve(ticket.ticket_id, approver_id="user-a", workspace_id="workspace-a", action=item)
        consumed = authority.consume(ticket.ticket_id, principal=user, action=item)
        self.assertEqual(consumed.state, ApprovalState.CONSUMED)
        self.assertEqual(ticket.state, ApprovalState.PENDING)
        with self.assertRaises(ApprovalError):
            authority.consume(ticket.ticket_id, principal=user, action=item)

    def test_pending_ticket_cannot_be_consumed_and_expired_ticket_fails_closed(self):
        now = [100.0]
        user = principal()
        item = action()
        authority = ApprovalAuthority(ttl_seconds=10, clock=lambda: now[0])
        ticket = authority.request(user, item)
        with self.assertRaises(ApprovalError):
            authority.consume(ticket.ticket_id, principal=user, action=item)
        now[0] = 110.0
        with self.assertRaises(ApprovalError):
            authority.approve(ticket.ticket_id, approver_id="user-a", workspace_id="workspace-a", action=item)
        self.assertEqual(authority.get_state(ticket.ticket_id), ApprovalState.EXPIRED)

    def test_returned_ticket_cannot_be_mutated_to_self_approve(self):
        user = principal()
        item = action()
        authority = ApprovalAuthority()
        ticket = authority.request(user, item)
        with self.assertRaises((AttributeError, TypeError)):
            ticket.state = ApprovalState.APPROVED
        with self.assertRaises(ApprovalError):
            authority.consume(ticket.ticket_id, principal=user, action=item)

    def test_concurrent_consumption_is_single_use(self):
        import threading
        user = principal()
        item = action()
        authority = ApprovalAuthority()
        ticket = authority.request(user, item)
        authority.approve(ticket.ticket_id, approver_id="user-a", workspace_id="workspace-a", action=item)
        outcomes = []
        def consume():
            try:
                authority.consume(ticket.ticket_id, principal=user, action=item)
                outcomes.append("success")
            except ApprovalError:
                outcomes.append("rejected")
        workers = [threading.Thread(target=consume) for _ in range(8)]
        for worker in workers:
            worker.start()
        for worker in workers:
            worker.join()
        self.assertEqual(outcomes.count("success"), 1)
        self.assertEqual(outcomes.count("rejected"), 7)

    def test_approval_cannot_cross_principal_or_workspace(self):
        user = principal()
        item = action()
        authority = ApprovalAuthority()
        ticket = authority.request(user, item)
        authority.approve(ticket.ticket_id, approver_id="user-a", workspace_id="workspace-a", action=item)
        with self.assertRaises(ApprovalError):
            authority.consume(ticket.ticket_id, principal=Principal("other", "workspace-a", frozenset(), True), action=item)


class AgenticAuditTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / "audit.sqlite"
        self.audit = AuditLog(self.path, clock=lambda: 123.0)

    def tearDown(self):
        self.temp.cleanup()

    def test_hash_chain_verifies_and_records_only_digest_metadata(self):
        secret_payload = "do-not-store-this-secret"
        digest = action(payload={"value": secret_payload}).digest
        self.audit.append(
            event_type="run.proposed", actor_id="user-a", workspace_id="workspace-a",
            run_id="run-1", outcome="proposed", payload_digest=digest,
        )
        records = self.audit.list_events()
        self.assertTrue(self.audit.verify())
        self.assertEqual(records[0]["payload_digest"], digest)
        self.assertNotIn(secret_payload, str(records))

    def test_audit_records_reject_update_and_delete(self):
        self.audit.append(event_type="run.proposed", actor_id="user-a", workspace_id="workspace-a", run_id="run-1", outcome="proposed")
        with sqlite3.connect(self.path) as connection:
            with self.assertRaises(sqlite3.IntegrityError):
                connection.execute("UPDATE audit_events SET event_json = '{}' WHERE sequence = 1")
            with self.assertRaises(sqlite3.IntegrityError):
                connection.execute("DELETE FROM audit_events WHERE sequence = 1")
        self.assertTrue(self.audit.verify())

    def test_concurrent_audit_appends_keep_a_valid_chain(self):
        import threading
        threads = [threading.Thread(target=lambda n=n: self.audit.append(
            event_type="run.proposed", actor_id="user-a", workspace_id="workspace-a",
            run_id=f"run-{n}", outcome="proposed")) for n in range(20)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()
        self.assertEqual(len(self.audit.list_events()), 20)
        self.assertTrue(self.audit.verify())

    def test_audit_hash_chain_detects_tampering(self):
        self.audit.append(event_type="run.proposed", actor_id="user-a", workspace_id="workspace-a", run_id="run-1", outcome="proposed")
        with sqlite3.connect(self.path) as connection:
            connection.execute("DROP TRIGGER audit_events_no_update")
            connection.execute("UPDATE audit_events SET event_json = '{}' WHERE sequence = 1")
        self.assertFalse(self.audit.verify())


class AgenticRunTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.audit = AuditLog(Path(self.temp.name) / "audit.sqlite")
        self.registry = RunRegistry(self.audit)
        self.user = principal()
        self.engine = PolicyEngine()
        self.authority = ApprovalAuthority()

    def tearDown(self):
        self.temp.cleanup()

    def test_read_only_run_can_start_only_after_policy_validation(self):
        record = self.registry.propose(self.user, action())
        with self.assertRaises(RunStateError):
            self.registry.start(record.run_id)
        self.registry.validate(record.run_id, self.engine.evaluate(self.user, record.action))
        self.assertEqual(self.registry.get(record.run_id).state, RunState.READY)
        self.registry.start(record.run_id)
        self.registry.succeed(record.run_id)
        self.assertEqual(self.registry.get(record.run_id).state, RunState.SUCCEEDED)
        self.assertTrue(self.audit.verify())

    def test_write_run_waits_for_exact_human_approval(self):
        item = action(risk=ActionRisk.WRITE, operation="write")
        record = self.registry.propose(self.user, item)
        decision = self.engine.evaluate(self.user, item)
        self.registry.validate(record.run_id, decision)
        self.assertEqual(self.registry.get(record.run_id).state, RunState.WAITING_APPROVAL)
        with self.assertRaises(RunStateError):
            self.registry.start(record.run_id)
        ticket = self.authority.request(self.user, item)
        self.authority.approve(ticket.ticket_id, approver_id="user-a", workspace_id="workspace-a", action=item)
        self.registry.approve(record.run_id, ticket.ticket_id, principal=self.user, authority=self.authority)
        self.registry.start(record.run_id)
        self.registry.succeed(record.run_id)
        self.assertEqual(self.registry.get(record.run_id).state, RunState.SUCCEEDED)

    def test_mutating_run_cannot_bypass_approval_with_inconsistent_decision(self):
        item = action(risk=ActionRisk.WRITE, operation="write")
        record = self.registry.propose(self.user, item)
        inconsistent = type(self.engine.evaluate(self.user, action()))(
            allowed=True, requires_human_approval=False, reason="bad caller", required_capability=item.required_capability
        )
        self.registry.validate(record.run_id, inconsistent)
        self.assertEqual(self.registry.get(record.run_id).state, RunState.WAITING_APPROVAL)
        with self.assertRaises(RunStateError):
            self.registry.start(record.run_id)

    def test_policy_denial_is_terminal_and_cannot_start(self):
        record = self.registry.propose(self.user, action())
        denied = self.engine.evaluate(principal(active=False), record.action)
        self.registry.validate(record.run_id, denied)
        self.assertEqual(self.registry.get(record.run_id).state, RunState.DENIED)
        with self.assertRaises(RunStateError):
            self.registry.start(record.run_id)

    def test_cancel_is_available_but_terminal_runs_cannot_be_reopened(self):
        record = self.registry.propose(self.user, action())
        self.registry.cancel(record.run_id)
        self.assertEqual(self.registry.get(record.run_id).state, RunState.CANCELLED)
        with self.assertRaises(RunStateError):
            self.registry.cancel(record.run_id)

    def test_action_approval_for_another_run_cannot_be_reused(self):
        first = action(risk=ActionRisk.WRITE, operation="write", payload={"record": 1})
        second = action(risk=ActionRisk.WRITE, operation="write", payload={"record": 2})
        one = self.registry.propose(self.user, first)
        two = self.registry.propose(self.user, second)
        self.registry.validate(one.run_id, self.engine.evaluate(self.user, first))
        self.registry.validate(two.run_id, self.engine.evaluate(self.user, second))
        ticket = self.authority.request(self.user, first)
        self.authority.approve(ticket.ticket_id, approver_id="user-a", workspace_id="workspace-a", action=first)
        with self.assertRaises(RunStateError):
            self.registry.approve(two.run_id, ticket.ticket_id, principal=self.user, authority=self.authority)
        self.registry.approve(one.run_id, ticket.ticket_id, principal=self.user, authority=self.authority)


if __name__ == "__main__":
    unittest.main()
