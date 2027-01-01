from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path
from typing import Any

from .evolution import (
    DEFAULT_DATASET_PATH,
    EvolutionError,
    build_offline_validation_report,
    build_remediation_proposals,
    load_dataset,
    run_local_evaluation,
)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Validate EquaAI's synthetic evaluation baseline or explicitly test a local loopback model."
    )
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET_PATH)
    parser.add_argument("--validate-only", action="store_true", help="Validate the dataset without invoking any model (default).")
    parser.add_argument("--run-local", action="store_true", help="Send synthetic test prompts only to a local loopback model.")
    parser.add_argument("--confirm-local-inference", action="store_true", help="Explicitly confirm that local inference may be run.")
    parser.add_argument("--local-url", default="http://127.0.0.1:8080/v1")
    parser.add_argument("--model", default=None, help="Optional local model identifier.")
    parser.add_argument("--repeat", type=int, default=1, help="Repeat the suite 1..3 times, sequentially.")
    parser.add_argument("--timeout", type=float, default=60, help="Per-request timeout in seconds (1..120).")
    parser.add_argument("--fail-under", type=float, default=70, help="Return exit code 1 when the weighted score is below this value.")
    parser.add_argument("--output", type=Path, default=None, help="Optional local JSON report path; raw prompts and responses are never written.")
    return parser


def _write_report(report: dict[str, Any], output: Path | None) -> None:
    serialized = json.dumps(report, ensure_ascii=False, indent=2, sort_keys=True) + "\n"
    if output is None:
        sys.stdout.write(serialized)
        return
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(serialized, encoding="utf-8")
    print("Report saved locally: " + str(output), file=sys.stderr)


async def _run(args: argparse.Namespace) -> int:
    if args.run_local and args.validate_only:
        raise EvolutionError("--run-local and --validate-only cannot be used together")
    if args.run_local and not args.confirm_local_inference:
        raise EvolutionError("--run-local requires --confirm-local-inference")
    if not 0 <= float(args.fail_under) <= 100:
        raise EvolutionError("--fail-under must be between 0 and 100")

    dataset_version, cases = load_dataset(args.dataset)
    if not args.run_local:
        report = build_offline_validation_report(dataset_version, cases)
        _write_report(report, args.output)
        return 0

    report = await run_local_evaluation(
        cases=cases,
        endpoint=args.local_url,
        model=args.model,
        repeats=args.repeat,
        timeout_seconds=args.timeout,
    )
    report["dataset_version"] = dataset_version
    report["remediation_proposals"] = build_remediation_proposals(report["results"])
    report["quality_gate"] = {
        "minimum_weighted_score": float(args.fail_under),
        "passed": report["summary"]["weighted_score"] >= float(args.fail_under),
    }
    _write_report(report, args.output)
    return 0 if report["quality_gate"]["passed"] else 1


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return asyncio.run(_run(args))
    except EvolutionError as exc:
        print(json.dumps({"error": str(exc), "model_execution": False}, ensure_ascii=False), file=sys.stderr)
        return 2
    except OSError as exc:
        print(json.dumps({"error": "local report I/O failed: " + type(exc).__name__}, ensure_ascii=False), file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
