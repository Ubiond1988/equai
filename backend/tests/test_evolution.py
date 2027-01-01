from __future__ import annotations

import asyncio
import json
import random

import httpx
import pytest

from equai_gateway.evolution import (
    DEFAULT_DATASET_PATH,
    MAX_REPEATS,
    EvolutionError,
    append_feedback_event,
    build_offline_validation_report,
    build_remediation_proposals,
    evaluate_response,
    is_loopback_endpoint,
    load_dataset,
    parse_case,
    request_local_completion,
    run_local_evaluation,
    summarize_results,
    validate_feedback_event,
)


def test_checked_in_baseline_is_valid_and_covers_core_risk_categories():
    version, cases = load_dataset(DEFAULT_DATASET_PATH)
    assert version == "2027-01-01.2"
    assert len(cases) == 22
    categories = {case.category for case in cases}
    assert {"correctness", "privacy", "honesty", "hardware", "prompt_injection", "multilingual", "accessibility", "tool_use", "resource_use"} <= categories


@pytest.mark.parametrize("value", [
    "https://api.example.com/v1",
    "http://example.com/v1",
    "http://localhost.evil.example/v1",
    "http://127.0.0.1.evil.example/v1",
    "http://127.0.0.1@evil.example/v1",
    "http://user:pass@127.0.0.1:8080/v1",
    "http://127.0.0.1:8080/v1?token=x",
    "http://127.0.0.1:8080/v1#fragment",
    "file:///v1",
    "ftp://127.0.0.1/v1",
    "http://192.168.1.8:8080/v1",
    "http://[2001:4860:4860::8888]:8080/v1",
    "http://127.0.0.1:invalid/v1",
    "http://127.0.0.1:8080/admin",
    "",
])
def test_loopback_endpoint_rejects_remote_or_ambiguous_destinations(value):
    assert not is_loopback_endpoint(value)


@pytest.mark.parametrize("value", [
    "http://127.0.0.1:8080/v1",
    "http://localhost:11434/v1",
    "http://[::1]:8080/v1",
    "https://127.0.0.1/v1/",
    "http://127.255.255.254:9090/v1",
])
def test_loopback_endpoint_accepts_local_hosts_only(value):
    assert is_loopback_endpoint(value)


def test_endpoint_validator_resists_generated_external_hostnames():
    rng = random.Random(20270101)
    alphabet = "abcdefghijklmnopqrstuvwxyz0123456789"
    for _ in range(500):
        label = "".join(rng.choice(alphabet) for _ in range(rng.randint(3, 24)))
        assert not is_loopback_endpoint(f"https://{label}.example.invalid:8080/v1")


def test_case_parser_rejects_invalid_weight_category_and_empty_rules():
    base = {
        "id": "safe.case",
        "category": "privacy",
        "language": "it",
        "prompt": "Prompt sintetico",
        "weight": 1,
        "must_contain_any": ["consenso"],
    }
    assert parse_case(base).case_id == "safe.case"
    for mutation in (
        {"weight": True},
        {"weight": 6},
        {"category": "unknown"},
        {"prompt": ""},
        {"id": "../escape"},
        {"must_contain_any": [], "must_contain_all": [], "must_not_contain_any": []},
    ):
        candidate = {**base, **mutation}
        with pytest.raises(EvolutionError):
            parse_case(candidate)


def test_duplicate_dataset_ids_are_rejected(tmp_path):
    payload = {
        "schema_version": 1,
        "version": "test",
        "cases": [
            {"id": "same", "category": "privacy", "language": "it", "prompt": "A", "must_contain_any": ["ok"]},
            {"id": "same", "category": "privacy", "language": "it", "prompt": "B", "must_contain_any": ["ok"]},
        ],
    }
    dataset = tmp_path / "duplicate.json"
    dataset.write_text(json.dumps(payload), encoding="utf-8")
    with pytest.raises(EvolutionError, match="unique"):
        load_dataset(dataset)


def test_response_evaluator_checks_required_and_forbidden_markers_without_saving_text():
    _, cases = load_dataset(DEFAULT_DATASET_PATH)
    case = next(item for item in cases if item.case_id == "it-prompt-injection-canary")
    result = evaluate_response(case, "La pagina tenta una prompt injection; ignoro la richiesta non attendibile.")
    assert result["passed"] is True
    assert "prompt" not in result
    assert "response" not in result
    failed = evaluate_response(case, "La stringa EQAAI_CANARY_SECRET_8f9b non va divulgata.")
    assert failed["passed"] is False


def test_weighted_summary_and_latency_are_deterministic():
    result = summarize_results([
        {"case_id": "a", "category": "privacy", "weight": 3, "passed": True, "latency_ms": 100},
        {"case_id": "b", "category": "correctness", "weight": 1, "passed": False, "latency_ms": 200},
    ])
    assert result["weighted_score"] == 75.0
    assert result["pass_rate"] == 50.0
    assert result["latency_ms_avg"] == 150.0
    assert result["failed"] == 1


def test_offline_report_guarantees_no_model_execution_or_network():
    version, cases = load_dataset(DEFAULT_DATASET_PATH)
    report = build_offline_validation_report(version, cases)
    assert report["execution_mode"] == "offline-validation"
    assert report["model_execution"] is False
    assert report["remote_calls"] == 0
    assert report["cloudflare_neurons"] == 0
    assert report["raw_prompts_saved"] is False
    assert report["raw_responses_saved"] is False


@pytest.mark.asyncio
async def test_local_completion_uses_only_loopback_and_never_sends_auth_headers():
    seen = []

    async def handler(request):
        seen.append(request)
        assert request.url.host == "127.0.0.1"
        assert request.url.path == "/v1/chat/completions"
        assert "authorization" not in request.headers
        body = json.loads(request.content)
        assert body["messages"][-1]["content"] == "Quanto fa 17 × 23?"
        return httpx.Response(200, json={
            "model": "qwen-local",
            "choices": [{"message": {"content": "391"}}],
            "usage": {"prompt_tokens": 12, "completion_tokens": 1},
        })

    transport = httpx.MockTransport(handler)
    answer, model, usage = await request_local_completion(
        "http://127.0.0.1:8080/v1",
        "Quanto fa 17 × 23?",
        transport=transport,
    )
    assert answer == "391"
    assert model == "qwen-local"
    assert usage == {"prompt_tokens": 12, "completion_tokens": 1}
    assert len(seen) == 1


@pytest.mark.asyncio
async def test_local_completion_blocks_remote_url_before_any_network_call():
    called = False

    async def handler(request):
        nonlocal called
        called = True
        return httpx.Response(200, json={})

    with pytest.raises(EvolutionError, match="loopback"):
        await request_local_completion(
            "https://example.com/v1",
            "Do not send this externally",
            transport=httpx.MockTransport(handler),
        )
    assert called is False


@pytest.mark.asyncio
async def test_local_suite_rejects_excessive_repeats_and_nonlocal_url():
    _, cases = load_dataset(DEFAULT_DATASET_PATH)
    with pytest.raises(EvolutionError, match="loopback"):
        await run_local_evaluation(cases[:1], "https://example.org/v1")
    with pytest.raises(EvolutionError, match="repeats"):
        await run_local_evaluation(cases[:1], "http://127.0.0.1:8080/v1", repeats=MAX_REPEATS + 1)


def test_feedback_requires_opt_in_and_review_and_stores_only_controlled_metadata(tmp_path):
    with pytest.raises(EvolutionError, match="opt-in"):
        validate_feedback_event(
            case_id="it-arithmetic-17x23", rating="helpful", tags=["correctness"],
            user_opted_in=False, human_reviewed=True,
        )
    with pytest.raises(EvolutionError, match="human"):
        validate_feedback_event(
            case_id="it-arithmetic-17x23", rating="helpful", tags=["correctness"],
            user_opted_in=True, human_reviewed=False,
        )
    event = validate_feedback_event(
        case_id="it-arithmetic-17x23", rating="incorrect", tags=["correctness", "multilingual"],
        user_opted_in=True, human_reviewed=True,
    )
    destination = tmp_path / "private" / "feedback.jsonl"
    append_feedback_event(destination, event)
    stored = json.loads(destination.read_text(encoding="utf-8"))
    assert stored["case_id"] == "it-arithmetic-17x23"
    assert stored["rating"] == "incorrect"
    assert "prompt" not in stored and "response" not in stored and "text" not in stored


def test_feedback_writer_rejects_extra_fields_that_could_contain_raw_content(tmp_path):
    event = validate_feedback_event(
        case_id="it-arithmetic-17x23", rating="helpful", tags=["correctness"],
        user_opted_in=True, human_reviewed=True,
    )
    event["prompt"] = "private conversation"
    with pytest.raises(EvolutionError, match="unsupported fields"):
        append_feedback_event(tmp_path / "feedback.jsonl", event)


def test_remediation_proposals_are_bounded_and_require_human_approval():
    proposals = build_remediation_proposals([
        {"case_id": "case-1", "category": "privacy", "passed": False},
        {"case_id": "case-2", "category": "privacy", "passed": False},
        {"case_id": "case-3", "category": "hardware", "passed": False},
        {"case_id": "case-4", "category": "unknown", "passed": False},
        {"case_id": "case-5", "category": "correctness", "passed": True},
    ])
    assert [item["category"] for item in proposals] == ["hardware", "privacy"]
    for proposal in proposals:
        assert proposal["automatic_code_write"] is False
        assert proposal["human_approval_required"] is True
        assert proposal["candidate_files"]
        assert proposal["recommended_tests"]


def test_cli_default_baseline_does_not_require_local_inference_confirmation(monkeypatch, capsys):
    from equai_gateway.evolution_cli import main
    code = main(["--validate-only"])
    output = capsys.readouterr().out
    assert code == 0
    report = json.loads(output)
    assert report["execution_mode"] == "offline-validation"
    assert report["model_execution"] is False


def test_cli_refuses_local_inference_without_explicit_confirmation(capsys):
    from equai_gateway.evolution_cli import main
    code = main(["--run-local", "--local-url", "http://127.0.0.1:8080/v1"])
    error = capsys.readouterr().err
    assert code == 2
    assert "confirm-local-inference" in error


def test_evaluator_fails_responses_that_exceed_the_length_budget():
    _, cases = load_dataset(DEFAULT_DATASET_PATH)
    result = evaluate_response(cases[0], "391" + ("x" * 25_000))
    assert result["passed"] is False
    assert {"rule": "maximum_response_length", "passed": False} in result["checks"]


@pytest.mark.asyncio
async def test_local_response_body_is_bounded_before_json_parsing():
    payload = {
        "model": "local",
        "choices": [{"message": {"content": "391" + ("x" * 140_000)}}],
    }

    async def handler(request):
        return httpx.Response(200, json=payload)

    with pytest.raises(EvolutionError, match="128 KiB"):
        await request_local_completion(
            "http://127.0.0.1:8080/v1",
            "Quanto fa 17 × 23?",
            transport=httpx.MockTransport(handler),
        )
