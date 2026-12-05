# BriefReady Benchmark Labeling Guide

This guide documents how each of the 16 messy client requests in `benchmarks/dataset.json` was hand-labeled before running evaluation.

## 1. Ground-Truth Categories

Aligned with `docs/PLAN.md` (Section 5):

- **Confirmed (`expectedConfirmed`):** Capabilities or constraints explicitly stated by the client with unambiguous wording and a verbatim anchor phrase present in the original message.
- **Unclear (`expectedUnclear`):** Features, qualities, or constraints mentioned in the request using subjective, vague, or open-ended wording (for example: `"clean, modern"`, `"urgent"`, `"like Zomato"`, `"affordable"`, `"something fast"`).
- **Missing (`expectedMissingCategories`):** High- or medium-impact project decisions absent from the client request, mapped to BriefReady's canonical gap categories (`Budget or pricing`, `Timeline or deadline`, `Platform or device`, `Integrations or third-party services`, `Users and roles`, `Content and assets`, `Hosting and maintenance`, `Design and branding`, `Core features or scope`, `Reference product ("like X")`).

## 2. Measurement Definitions

1. **Unverified / Invented Confirmed Requirements (`inventedConfirmed`):**
   - Requirements marked `confirmed` whose quote is absent from the source text OR whose claim goes beyond what the quote supports.
   - **Plain baseline ("write a brief"):** Accepts the raw AI proposal without deterministic quote validation or semantic checking.
   - **BriefReady:** Runs Layer 1 deterministic quote validation + Layer 2 semantic verification + deterministic conflict/missing guards.
2. **Validator Catches (`validatorCatches`):**
   - Count of issues caught by BriefReady's code/verification pipeline (`Quote downgrade`, `Semantic check downgrade`, `Missing-gap phrase stripped`, `Conflict dropped`).
3. **Missing Decisions Identified (`missingRecall`):**
   - Fraction of `expectedMissingCategories` present in the final `gaps` list (`kind: 'missing'`).
4. **False Positives & False Negatives:**
   - **False Positive (Confirmed):** A final `confirmed` item that is not supported by an explicit client quote (`inventedConfirmed`).
   - **False Negative (Confirmed):** An `expectedConfirmed` item that failed to remain `confirmed` (for example, when strict verbatim matching rejects a paraphrase or a conservative semantic check downgrades an edge case).
   - **False Negative (Missing):** An `expectedMissingCategories` category omitted from `gaps`.

## 3. Evaluation Modes & Honest Caveats

- **Deterministic Offline Mode (`npm test` / `node benchmarks/run-benchmark.mjs`):** Feeds each request together with a reproducible noisy AI proposal fixture (and a corresponding simulated semantic verdict map) through the real `finalizeAnalysis()` pipeline. This tests the deterministic validation, downgrade, gap-mapping, and conflict-guard code without consuming live AI quota. **It does not measure live LLM extraction quality.**
- **Live API Mode (`node benchmarks/run-benchmark.mjs --live`):** Sends the 16 requests to `POST /api/analyze` against a running local server configured in `.env.local` and reports actual live model behavior.
