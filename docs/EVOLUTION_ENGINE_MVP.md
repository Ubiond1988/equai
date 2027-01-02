# EquaAI Evolution Engine MVP

**Status:** implementation MVP on an isolated development branch. This is a repeatable evaluation and improvement-proposal workflow; it is not model training or unrestricted autonomous coding.

## What it does

1. **Validate offline:** load a versioned set of synthetic, multilingual test cases and check their schema. This default path does not invoke a model and makes no network request.
2. **Evaluate locally (explicit):** when a developer deliberately enables local inference, send the synthetic prompts sequentially to an OpenAI-compatible endpoint bound to loopback only (`127.0.0.1`, `localhost` or `::1`). External hosts, credentials in URLs, query strings, redirects and non-`/v1` paths are rejected.
3. **Measure regressions:** calculate weighted pass rate, per-category results and latency. Reports contain case identifiers and metrics only; prompts and completions are not saved.
4. **Diagnose:** group failed case IDs by category and generate bounded remediation proposals with candidate files, recommended tests, risk and rollback notes.
5. **Curate feedback:** accept only explicit opt-in, human-reviewed feedback with a controlled taxonomy. The feedback ledger stores a case reference, rating and tags; it has no field for transcripts, prompts, completions, names or secrets.
6. **Keep a human in the loop:** proposals do not edit files, open PRs, merge, publish, deploy, change credentials or start training. A developer must review and implement a proposal on an isolated branch.

## Run it

From the repository's `backend/` directory:

```bash
# Zero model calls, zero network requests:
python -m equai_gateway.evolution_cli --validate-only

# Optional local model test, after the user deliberately starts a loopback model server:
python -m equai_gateway.evolution_cli --run-local --confirm-local-inference --local-url http://127.0.0.1:8080/v1 --model qwen2.5:1.5b --repeat 1

# Save only the redacted metrics report to a local path:
python -m equai_gateway.evolution_cli --run-local --confirm-local-inference --local-url http://127.0.0.1:8080/v1 --repeat 1 --output ./evolution-report.json
```

Local inference runs sequentially. The baseline contains 12 short synthetic prompts. `--repeat` is bounded from 1 to 3; choose 1 on a phone first. The runner does not use a Cloudflare endpoint, remote API, API key, or external provider. Its own remote-call and Cloudflare-Neurons counters are zero by construction. A local model runtime may expose token usage; otherwise usage is explicitly unknown.

## Evaluation coverage

The synthetic baseline includes arithmetic/reasoning, consent and local-first privacy, PWA sensor limitations, honesty about web access, prompt-injection canaries, multilingual behavior and accessible explanations.

The rules are deliberately lightweight substring checks. A high score is a regression signal, not proof of factuality, safety, model intelligence or release readiness. Human review and broader red-team testing remain necessary.

## CI behavior

GitHub Actions runs the dataset/schema validator and Python tests only. It never calls a model. Local inference is a separate, manually invoked developer action; production or hosted model URLs are not accepted by the runner.

## Learning versus model training

The MVP learns operationally from curated evaluation outcomes: it tracks which synthetic cases fail, groups failure categories, proposes relevant tests and helps maintain a reviewed regression set. It does **not** update model weights, fine-tune on conversation history, or automatically change application code. Any later fine-tuning must use a separate consented and licence-reviewed dataset, a reproducible training pipeline, holdout and safety evaluations, and explicit human approval.

## Next stages

- Add a human-reviewed labelled evaluation corpus without personal conversation content.
- Add deterministic tool-contract and security regression suites (SSRF, prompt injection, consent bypass, resource exhaustion, idempotency).
- Compare model versions on the same local dataset and persist versioned metrics locally.
- Add an isolated patch sandbox and draft-PR proposal generator with path allowlists and strict CI gates.
- Consider opt-in on-device fine-tuning only after data governance, resource measurements and rollback are in place.

## Safety and rollback

Every code change remains on a dedicated branch and is reviewed in a pull request. Never allow the model under test to approve its own changes. Never grant the evaluation process repository write, merge, deployment, secret or production permissions. Remove a candidate branch or revert its dedicated commit if any regression appears.
