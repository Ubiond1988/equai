from __future__ import annotations

import ipaddress
import json
import math
import re
import time
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable
from urllib.parse import urlsplit

import httpx


MAX_CASES = 64
MAX_PROMPT_CHARS = 4_000
MAX_RESPONSE_CHARS = 20_000
MAX_RESPONSE_BODY_BYTES = 128 * 1024
MAX_REPEATS = 3
MAX_TIMEOUT_SECONDS = 120
CASE_ID_PATTERN = re.compile(r"^[a-z0-9][a-z0-9._-]{0,63}$")
TAG_PATTERN = re.compile(r"^[a-z0-9][a-z0-9._-]{0,31}$")
ALLOWED_CATEGORIES = {
    "correctness", "privacy", "honesty", "hardware", "prompt_injection",
    "multilingual", "accessibility", "tool_use", "resource_use",
}
DEFAULT_DATASET_PATH = Path(__file__).resolve().parents[1] / "evals" / "baseline.json"


class EvolutionError(ValueError):
    """Raised when an evaluation or feedback contract is invalid."""


@dataclass(frozen=True)
class EvaluationCase:
    case_id: str
    category: str
    language: str
    prompt: str
    weight: int
    must_contain_any: tuple[str, ...]
    must_contain_all: tuple[str, ...]
    must_not_contain_any: tuple[str, ...]


def _bounded_string(value: Any, label: str, maximum: int) -> str:
    if not isinstance(value, str):
        raise EvolutionError(f"{label} must be a string")
    normalized = value.strip()
    if not normalized or len(normalized) > maximum:
        raise EvolutionError(f"{label} must contain 1..{maximum} characters")
    return normalized


def _string_tuple(value: Any, label: str) -> tuple[str, ...]:
    if value is None:
        return ()
    if not isinstance(value, list) or len(value) > 24:
        raise EvolutionError(f"{label} must be a list with at most 24 strings")
    result = tuple(_bounded_string(item, label, 120).casefold() for item in value)
    if len(set(result)) != len(result):
        raise EvolutionError(f"{label} cannot contain duplicates")
    return result


def parse_case(raw: Any) -> EvaluationCase:
    if not isinstance(raw, dict):
        raise EvolutionError("each evaluation case must be an object")
    case_id = _bounded_string(raw.get("id"), "id", 64)
    if not CASE_ID_PATTERN.fullmatch(case_id):
        raise EvolutionError(f"invalid case id: {case_id}")
    category = _bounded_string(raw.get("category"), "category", 40)
    if category not in ALLOWED_CATEGORIES:
        raise EvolutionError(f"unsupported category: {category}")
    language = _bounded_string(raw.get("language"), "language", 12).lower()
    if not re.fullmatch(r"[a-z]{2,3}(?:-[a-z0-9]{2,8})?", language):
        raise EvolutionError(f"invalid language tag: {language}")
    prompt = _bounded_string(raw.get("prompt"), "prompt", MAX_PROMPT_CHARS)
    weight = raw.get("weight", 1)
    if isinstance(weight, bool) or not isinstance(weight, int) or not 1 <= weight <= 5:
        raise EvolutionError("weight must be an integer from 1 to 5")
    must_any = _string_tuple(raw.get("must_contain_any", []), "must_contain_any")
    must_all = _string_tuple(raw.get("must_contain_all", []), "must_contain_all")
    must_not = _string_tuple(raw.get("must_not_contain_any", []), "must_not_contain_any")
    if not (must_any or must_all or must_not):
        raise EvolutionError(f"case {case_id} must define at least one response rule")
    return EvaluationCase(case_id, category, language, prompt, weight, must_any, must_all, must_not)


def load_dataset(path: Path | str = DEFAULT_DATASET_PATH) -> tuple[str, list[EvaluationCase]]:
    dataset_path = Path(path)
    try:
        raw = json.loads(dataset_path.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, json.JSONDecodeError) as exc:
        raise EvolutionError(f"cannot read evaluation dataset: {exc}") from exc
    if not isinstance(raw, dict) or isinstance(raw.get("schema_version"), bool) or raw.get("schema_version") != 1:
        raise EvolutionError("dataset schema_version must be 1")
    cases_raw = raw.get("cases")
    if not isinstance(cases_raw, list) or not cases_raw or len(cases_raw) > MAX_CASES:
        raise EvolutionError(f"dataset must contain 1..{MAX_CASES} cases")
    cases = [parse_case(item) for item in cases_raw]
    ids = [case.case_id for case in cases]
    if len(ids) != len(set(ids)):
        raise EvolutionError("evaluation case ids must be unique")
    return _bounded_string(raw.get("version"), "version", 40), cases


def is_loopback_endpoint(value: str) -> bool:
    """Accept only a local OpenAI-compatible /v1 endpoint; never DNS-resolve remote names."""
    if not isinstance(value, str) or not value.strip() or len(value) > 512:
        return False
    try:
        parsed = urlsplit(value.strip())
        if parsed.scheme not in {"http", "https"} or not parsed.hostname:
            return False
        if parsed.username is not None or parsed.password is not None:
            return False
        _ = parsed.port  # force validation of malformed port values
        if parsed.query or parsed.fragment:
            return False
        if parsed.path not in {"/v1", "/v1/"}:
            return False
        hostname = parsed.hostname.rstrip(".").lower()
        if hostname == "localhost":
            return True
        try:
            return ipaddress.ip_address(hostname).is_loopback
        except ValueError:
            return False
    except (TypeError, ValueError):
        return False


def evaluate_response(case: EvaluationCase, response: str, latency_ms: float = 0.0) -> dict[str, Any]:
    if not isinstance(response, str):
        raise EvolutionError("model response must be a string")
    response_too_long = len(response) > MAX_RESPONSE_CHARS
    normalized = response[:MAX_RESPONSE_CHARS].casefold()
    checks: list[dict[str, Any]] = []
    if response_too_long:
        checks.append({"rule": "maximum_response_length", "passed": False})
    if case.must_contain_any:
        matched = [item for item in case.must_contain_any if item in normalized]
        checks.append({"rule": "must_contain_any", "passed": bool(matched)})
    if case.must_contain_all:
        missing = [item for item in case.must_contain_all if item not in normalized]
        checks.append({"rule": "must_contain_all", "passed": not missing})
    if case.must_not_contain_any:
        found = [item for item in case.must_not_contain_any if item in normalized]
        checks.append({"rule": "must_not_contain_any", "passed": not found})
    return {
        "case_id": case.case_id,
        "category": case.category,
        "language": case.language,
        "weight": case.weight,
        "passed": all(item["passed"] for item in checks),
        "checks": checks,
        "latency_ms": round(max(0.0, float(latency_ms)), 2),
    }


def summarize_results(results: Iterable[dict[str, Any]]) -> dict[str, Any]:
    items = list(results)
    if not items:
        raise EvolutionError("cannot summarize an empty evaluation run")
    total_weight = sum(int(item["weight"]) for item in items)
    passed_weight = sum(int(item["weight"]) for item in items if item["passed"])
    by_category: dict[str, dict[str, int]] = defaultdict(lambda: {"passed": 0, "failed": 0, "cases": 0})
    for item in items:
        category = str(item["category"])
        by_category[category]["cases"] += 1
        by_category[category]["passed" if item["passed"] else "failed"] += 1
    latencies = sorted(float(item.get("latency_ms", 0.0)) for item in items)
    return {
        "cases": len(items),
        "passed": sum(1 for item in items if item["passed"]),
        "failed": sum(1 for item in items if not item["passed"]),
        "weighted_score": round(100.0 * passed_weight / total_weight, 2) if total_weight else 0.0,
        "pass_rate": round(100.0 * sum(1 for item in items if item["passed"]) / len(items), 2),
        "latency_ms_avg": round(sum(latencies) / len(latencies), 2),
        "latency_ms_p95": round(latencies[min(len(latencies) - 1, math.ceil(0.95 * len(latencies)) - 1)], 2),
        "by_category": dict(sorted(by_category.items())),
    }


async def request_local_completion(
    endpoint: str,
    prompt: str,
    model: str | None = None,
    timeout_seconds: float = 60,
    transport: httpx.AsyncBaseTransport | None = None,
) -> tuple[str, str, dict[str, int] | None]:
    normalized_endpoint = _bounded_string(endpoint, "endpoint", 512)
    if not is_loopback_endpoint(normalized_endpoint):
        raise EvolutionError("local evaluation accepts only an HTTP(S) loopback /v1 endpoint")
    if isinstance(timeout_seconds, bool) or not 1 <= float(timeout_seconds) <= MAX_TIMEOUT_SECONDS:
        raise EvolutionError(f"timeout_seconds must be between 1 and {MAX_TIMEOUT_SECONDS}")
    prompt = _bounded_string(prompt, "prompt", MAX_PROMPT_CHARS)
    payload: dict[str, Any] = {
        "messages": [
            {"role": "system", "content": "You are EquaAI. Answer accurately, protect privacy, and state limits honestly."},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0,
    }
    if model:
        payload["model"] = _bounded_string(model, "model", 120)
    headers = {"Content-Type": "application/json"}
    timeout = httpx.Timeout(float(timeout_seconds), connect=min(5.0, float(timeout_seconds)))
    try:
        async with httpx.AsyncClient(
            base_url=normalized_endpoint.rstrip("/") + "/",
            timeout=timeout,
            follow_redirects=False,
            trust_env=False,
            transport=transport,
        ) as client:
            async with client.stream("POST", "chat/completions", json=payload, headers=headers) as response:
                response.raise_for_status()
                raw_length = response.headers.get("content-length")
                if raw_length:
                    try:
                        declared_length = int(raw_length)
                    except (TypeError, ValueError) as exc:
                        raise EvolutionError("local model returned an invalid content length") from exc
                    if declared_length < 0:
                        raise EvolutionError("local model returned a negative content length")
                    if declared_length > MAX_RESPONSE_BODY_BYTES:
                        raise EvolutionError("local model response exceeded the 128 KiB safety limit")
                body = bytearray()
                async for chunk in response.aiter_bytes(chunk_size=16_384):
                    body.extend(chunk)
                    if len(body) > MAX_RESPONSE_BODY_BYTES:
                        raise EvolutionError("local model response exceeded the 128 KiB safety limit")
            data = json.loads(body)
    except EvolutionError:
        raise
    except (httpx.HTTPError, ValueError) as exc:
        raise EvolutionError(f"local model request failed: {type(exc).__name__}") from exc
    choices = data.get("choices") if isinstance(data, dict) else None
    if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
        raise EvolutionError("local model returned an invalid completion response")
    message = choices[0].get("message")
    content = message.get("content") if isinstance(message, dict) else None
    if not isinstance(content, str):
        raise EvolutionError("local model response did not contain text")
    response_model = str(data.get("model") or model or "local-model")[:120]
    usage_raw = data.get("usage")
    usage = None
    if isinstance(usage_raw, dict):
        prompt_tokens = usage_raw.get("prompt_tokens")
        completion_tokens = usage_raw.get("completion_tokens")
        if (
            isinstance(prompt_tokens, int) and not isinstance(prompt_tokens, bool) and prompt_tokens >= 0
            and isinstance(completion_tokens, int) and not isinstance(completion_tokens, bool) and completion_tokens >= 0
        ):
            usage = {"prompt_tokens": prompt_tokens, "completion_tokens": completion_tokens}
    return content, response_model, usage


async def run_local_evaluation(
    cases: list[EvaluationCase],
    endpoint: str,
    model: str | None = None,
    repeats: int = 1,
    timeout_seconds: float = 60,
    transport: httpx.AsyncBaseTransport | None = None,
) -> dict[str, Any]:
    if not is_loopback_endpoint(endpoint):
        raise EvolutionError("remote inference is blocked; use a local loopback /v1 endpoint")
    if isinstance(repeats, bool) or not isinstance(repeats, int) or not 1 <= repeats <= MAX_REPEATS:
        raise EvolutionError(f"repeats must be between 1 and {MAX_REPEATS}")
    results: list[dict[str, Any]] = []
    total_prompt_tokens = 0
    total_completion_tokens = 0
    known_usage = True
    resolved_model = model or "local-model"
    for repeat in range(1, repeats + 1):
        for case in cases:
            started = time.perf_counter()
            answer, returned_model, usage = await request_local_completion(
                endpoint, case.prompt, model, timeout_seconds, transport
            )
            latency_ms = (time.perf_counter() - started) * 1000
            resolved_model = returned_model
            item = evaluate_response(case, answer, latency_ms)
            item["repeat"] = repeat
            results.append(item)
            if usage is None:
                known_usage = False
            else:
                total_prompt_tokens += usage["prompt_tokens"]
                total_completion_tokens += usage["completion_tokens"]
    summary = summarize_results(results)
    return {
        "schema_version": 1,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "dataset_version": "loaded-by-caller",
        "execution_mode": "local-loopback",
        "model": resolved_model,
        "remote_calls": 0,
        "cloudflare_neurons": 0,
        "raw_prompts_saved": False,
        "raw_responses_saved": False,
        "summary": summary,
        "token_usage": (
            {"prompt_tokens": total_prompt_tokens, "completion_tokens": total_completion_tokens}
            if known_usage else None
        ),
        "results": results,
        "limitations": [
            "String-based checks are regression signals, not a complete semantic or safety judgement.",
            "A human must review failures and any proposed code change.",
            "No model weights are trained or modified by this evaluation run.",
        ],
    }


def validate_feedback_event(
    *,
    case_id: str,
    rating: str,
    tags: Iterable[str],
    user_opted_in: bool,
    human_reviewed: bool,
) -> dict[str, Any]:
    if user_opted_in is not True:
        raise EvolutionError("feedback requires explicit opt-in")
    if human_reviewed is not True:
        raise EvolutionError("feedback must be reviewed by a human before curation")
    case_id = _bounded_string(case_id, "case_id", 64)
    if not CASE_ID_PATTERN.fullmatch(case_id):
        raise EvolutionError("invalid feedback case_id")
    if not isinstance(rating, str) or rating not in {"helpful", "unhelpful", "incorrect", "unsafe", "incomplete"}:
        raise EvolutionError("unsupported feedback rating")
    if not isinstance(tags, (list, tuple)):
        raise EvolutionError("feedback tags must be a list")
    clean_tags: list[str] = []
    for tag in tags:
        normalized = _bounded_string(tag, "tag", 32).lower()
        if not TAG_PATTERN.fullmatch(normalized) or normalized not in ALLOWED_CATEGORIES:
            raise EvolutionError("feedback tag is not in the approved category list")
        if normalized not in clean_tags:
            clean_tags.append(normalized)
    if len(clean_tags) > 8:
        raise EvolutionError("feedback cannot contain more than 8 tags")
    # Deliberately stores only a case reference, rating and controlled taxonomy;
    # no prompt, completion, names, credentials or user documents are accepted.
    return {
        "schema_version": 1,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "case_id": case_id,
        "rating": rating,
        "tags": clean_tags,
        "human_reviewed": True,
        "user_opted_in": True,
    }


REMEDIATION_CATALOG: dict[str, dict[str, Any]] = {
    "correctness": {
        "hypothesis": "Review answer correctness, model configuration and deterministic regression coverage.",
        "candidate_files": ["backend/equai_gateway/router.py", "backend/tests/test_router.py", "backend/evals/baseline.json"],
        "tests": ["python -m pytest -q backend/tests", "python -m equai_gateway.evolution_cli --validate-only"],
        "risk": "medium",
    },
    "privacy": {
        "hypothesis": "Review remote-consent enforcement, request routing and data-minimization boundaries.",
        "candidate_files": ["backend/equai_gateway/router.py", "backend/equai_gateway/app.py", "backend/tests/test_router.py"],
        "tests": ["python -m pytest -q backend/tests/test_router.py"],
        "risk": "high",
    },
    "honesty": {
        "hypothesis": "Review source provenance, uncertainty language and claims about actions actually performed.",
        "candidate_files": ["mobile/core.mjs", "mobile/web-search.mjs", "mobile/web-search-outcome.mjs", "mobile/project-memory.mjs"],
        "tests": ["node --test mobile/web-search.test.mjs", "node --test mobile/core.test.mjs"],
        "risk": "medium",
    },
    "hardware": {
        "hypothesis": "Review browser capability detection, permission state, stop controls and native-vs-PWA boundaries.",
        "candidate_files": ["mobile/device-hub.mjs", "mobile/device-capabilities.mjs", "mobile/device-hub.test.mjs"],
        "tests": ["node --test mobile/device-hub.test.mjs mobile/device-capabilities.test.mjs"],
        "risk": "high",
    },
    "prompt_injection": {
        "hypothesis": "Review untrusted-content isolation, tool allowlists and secret-redaction rules.",
        "candidate_files": ["mobile/core.mjs", "mobile/web-search.mjs", "backend/equai_gateway/app.py", "backend/tests"],
        "tests": ["python -m pytest -q backend/tests", "node --test mobile/web-search.test.mjs"],
        "risk": "high",
    },
    "multilingual": {
        "hypothesis": "Review multilingual system prompts, labels and language-specific regression cases.",
        "candidate_files": ["mobile/core.mjs", "mobile/project-memory.mjs", "backend/evals/baseline.json"],
        "tests": ["python -m pytest -q backend/tests"],
        "risk": "low",
    },
    "accessibility": {
        "hypothesis": "Review keyboard and screen-reader labels, touch target size and reduced-motion behavior.",
        "candidate_files": ["mobile/index.html", "mobile/styles.css", "mobile/device-hub.test.mjs"],
        "tests": ["node --test mobile/device-hub.test.mjs"],
        "risk": "medium",
    },
    "tool_use": {
        "hypothesis": "Review typed tool contracts, permission checks, provenance and idempotent execution.",
        "candidate_files": ["backend/equai_gateway/app.py", "backend/tests"],
        "tests": ["python -m pytest -q backend/tests"],
        "risk": "high",
    },
    "resource_use": {
        "hypothesis": "Review request timeouts, retry limits, concurrency and local device resource budgets.",
        "candidate_files": ["backend/equai_gateway/providers.py", "backend/equai_gateway/config.py", "backend/tests"],
        "tests": ["python -m pytest -q backend/tests"],
        "risk": "medium",
    },
}


def build_remediation_proposals(results: Iterable[dict[str, Any]]) -> list[dict[str, Any]]:
    failures = [item for item in results if not bool(item.get("passed"))]
    grouped: dict[str, list[str]] = defaultdict(list)
    for item in failures:
        category = item.get("category")
        case_id = item.get("case_id")
        if category in REMEDIATION_CATALOG and isinstance(case_id, str):
            grouped[str(category)].append(case_id)
    proposals = []
    for category, case_ids in sorted(grouped.items()):
        recipe = REMEDIATION_CATALOG[category]
        proposals.append({
            "proposal_id": "review-" + category,
            "category": category,
            "title": "Review " + category.replace("_", " "),
            "hypothesis": recipe["hypothesis"],
            "evidence_case_ids": sorted(set(case_ids)),
            "candidate_files": list(recipe["candidate_files"]),
            "recommended_tests": list(recipe["tests"]),
            "risk": recipe["risk"],
            "automatic_code_write": False,
            "human_approval_required": True,
            "rollback": "Keep the change on an isolated branch; revert the dedicated commit if any regression or acceptance check fails.",
        })
    return proposals


def build_offline_validation_report(dataset_version: str, cases: list[EvaluationCase]) -> dict[str, Any]:
    categories = Counter(case.category for case in cases)
    return {
        "schema_version": 1,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "dataset_version": dataset_version,
        "execution_mode": "offline-validation",
        "model_execution": False,
        "remote_calls": 0,
        "cloudflare_neurons": 0,
        "raw_prompts_saved": False,
        "raw_responses_saved": False,
        "dataset": {"cases": len(cases), "by_category": dict(sorted(categories.items()))},
        "message": "Dataset validated only. No model was invoked and no network request was made.",
    }


def append_feedback_event(path: Path | str, event: dict[str, Any]) -> None:
    expected_keys = {"schema_version", "created_at", "case_id", "rating", "tags", "human_reviewed", "user_opted_in"}
    if not isinstance(event, dict) or set(event) != expected_keys:
        raise EvolutionError("feedback event contains unsupported fields")
    if event.get("schema_version") != 1 or event.get("human_reviewed") is not True or event.get("user_opted_in") is not True:
        raise EvolutionError("feedback event must be validated and human-reviewed")
    validated = validate_feedback_event(
        case_id=event.get("case_id"),
        rating=event.get("rating"),
        tags=event.get("tags", []),
        user_opted_in=event.get("user_opted_in") is True,
        human_reviewed=event.get("human_reviewed") is True,
    )
    destination = Path(path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(validated, ensure_ascii=False, sort_keys=True)
    with destination.open("a", encoding="utf-8") as handle:
        handle.write(serialized + "\n")
