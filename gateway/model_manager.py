"""Deterministic, free-first model candidate ranking for EquaAI.

This module is a policy foundation only. It does not discover providers, verify
pricing, download weights, or make network requests. Provider availability and
free-tier eligibility must be supplied by a trusted, current source.
"""
from __future__ import annotations

from typing import Any


def rank_candidates(
    candidates: list[dict[str, Any]],
    *,
    required_capabilities: set[str] | None = None,
    minimum_context: int = 0,
    prefer_local: bool = True,
    allow_paid: bool = False,
) -> list[dict[str, Any]]:
    """Return eligible candidates in deterministic preference order.

    Required candidate fields:
      id, enabled, available, pricing_class ("free" or "paid"),
      capabilities (list[str]), context_tokens (int), locality ("local"|"cloud").

    Optional fields: latency_ms (number), privacy_score (0..100).
    Paid candidates are excluded unless allow_paid is explicitly True.
    Unknown pricing classes and malformed candidates fail closed.
    """
    required = required_capabilities or set()
    eligible: list[tuple[tuple[float, ...], dict[str, Any]]] = []

    for candidate in candidates:
        if not isinstance(candidate, dict):
            continue
        if not isinstance(candidate.get("id"), str) or not candidate["id"].strip():
            continue
        if candidate.get("enabled") is not True or candidate.get("available") is not True:
            continue
        pricing = candidate.get("pricing_class")
        if pricing not in {"free", "paid"}:
            continue
        if pricing == "paid" and not allow_paid:
            continue
        capabilities = candidate.get("capabilities", [])
        if not isinstance(capabilities, list) or not all(isinstance(x, str) for x in capabilities):
            continue
        if not required.issubset(set(capabilities)):
            continue
        context = candidate.get("context_tokens", 0)
        if isinstance(context, bool) or not isinstance(context, int) or context < minimum_context:
            continue
        locality = candidate.get("locality")
        if locality not in {"local", "cloud"}:
            continue
        latency = candidate.get("latency_ms", 10_000)
        privacy = candidate.get("privacy_score", 0)
        if isinstance(latency, bool) or not isinstance(latency, (int, float)) or latency < 0:
            latency = 10_000
        if isinstance(privacy, bool) or not isinstance(privacy, (int, float)):
            privacy = 0
        privacy = min(100, max(0, privacy))

        # Lexicographic ranking: free before paid; local preference; privacy;
        # sufficient context; then lower observed latency; stable id tie-break.
        score = (
            0 if pricing == "free" else 1,
            0 if prefer_local and locality == "local" else 1,
            -float(privacy),
            -context,
            float(latency),
        )
        eligible.append((score, candidate))

    eligible.sort(key=lambda item: (item[0], item[1]["id"].casefold()))
    return [candidate for _, candidate in eligible]
