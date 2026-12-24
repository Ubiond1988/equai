"""Tests for deterministic free-first model candidate ranking."""
from __future__ import annotations

import unittest

from gateway.model_manager import rank_candidates


def candidate(model_id, **overrides):
    data = {
        "id": model_id,
        "enabled": True,
        "available": True,
        "pricing_class": "free",
        "capabilities": ["chat"],
        "context_tokens": 8192,
        "locality": "cloud",
        "latency_ms": 100,
        "privacy_score": 50,
    }
    data.update(overrides)
    return data


class ModelManagerTests(unittest.TestCase):
    def test_free_candidates_rank_before_paid_even_if_paid_is_faster(self):
        items = [
            candidate("paid-fast", pricing_class="paid", latency_ms=1),
            candidate("free-slow", latency_ms=900),
        ]
        self.assertEqual(
            [x["id"] for x in rank_candidates(items, allow_paid=True)],
            ["free-slow", "paid-fast"],
        )

    def test_paid_is_excluded_without_explicit_opt_in(self):
        self.assertEqual(
            rank_candidates([candidate("paid", pricing_class="paid")]),
            [],
        )

    def test_local_preference_applies_within_same_pricing_class(self):
        items = [
            candidate("cloud", locality="cloud", privacy_score=99),
            candidate("local", locality="local", privacy_score=1),
        ]
        self.assertEqual(
            [x["id"] for x in rank_candidates(items)],
            ["local", "cloud"],
        )

    def test_capability_and_context_requirements_filter_candidates(self):
        items = [
            candidate("chat-only"),
            candidate("vision", capabilities=["chat", "vision"], context_tokens=32000),
        ]
        selected = rank_candidates(
            items, required_capabilities={"vision"}, minimum_context=16000
        )
        self.assertEqual([x["id"] for x in selected], ["vision"])

    def test_unknown_pricing_and_disabled_candidates_fail_closed(self):
        items = [
            candidate("unknown", pricing_class="unknown"),
            candidate("disabled", enabled=False),
            candidate("not-available", available=False),
        ]
        self.assertEqual(rank_candidates(items, allow_paid=True), [])

    def test_invalid_candidate_shapes_are_ignored(self):
        items = [
            None,
            {},
            candidate("bad-context", context_tokens="huge"),
            candidate("bad-capabilities", capabilities="chat"),
            candidate("valid"),
        ]
        self.assertEqual([x["id"] for x in rank_candidates(items)], ["valid"])

    def test_ties_are_stable_by_identifier(self):
        items = [candidate("zeta"), candidate("Alpha")]
        self.assertEqual(
            [x["id"] for x in rank_candidates(items)], ["Alpha", "zeta"]
        )


if __name__ == "__main__":
    unittest.main()
