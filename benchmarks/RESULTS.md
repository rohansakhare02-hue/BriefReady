# BriefReady Benchmark Results (Phase 4)

> **Evaluation mode:** Deterministic offline evaluation using 16 hand-labeled messy client requests (`benchmarks/dataset.json`) paired with simulated noisy AI proposals and semantic verdicts.  
> **Important honesty note:** These numbers measure BriefReady's deterministic Layer 1 + Layer 2 validation pipeline, conflict guard, and gap rules against reproducible failure cases without spending live AI quota. They do **not** measure live LLM extraction quality on unseen prompts; use `node benchmarks/run-benchmark.mjs --live` with a funded `.env.local` key for live runs.

## Summary Comparison (16 Messy Client Requests)

| Metric | Plain Baseline (Unvalidated Proposal) | BriefReady (Two-Layer Validation) |
| --- | --- | --- |
| Total `Confirmed` items output | 45 | 36 |
| Unsupported / invented `Confirmed` items (False Positives) | **9 / 45 (20.0%)** | **0 / 36 (0.0%)** |
| Issues caught by Validator (`Caught` log entries) | 0 | **11** (9 quote/semantic downgrades, 1 ungrounded conflict dropped, 1 missing-gap phrase stripped) |
| `Confirmed` recall vs. 38 expected explicit items | 38 / 38 (paraphrased/overclaimed items included) | 36 / 38 (**2 conservative false negatives**) |
| `Missing` gap categories flagged (`kind: 'missing'`) | Not structured in a plain brief | **51 / 54 (94.4%)** |

## Honest Failure & Tradeoff Breakdown

1. **Conservative False Negatives on `Confirmed` (2 / 38):**
   - `bm-03`: The AI proposal bundled an unstated capability (`Multi-currency Stripe`) onto an explicit `online UPI checkout` quote; Layer 2 downgraded the overclaimed item to `Unclear`, dropping `Confirmed` count by 1 until re-phrased accurately.
   - `bm-07`: The AI paraphrased `"place bulk orders"` as `"distributors can submit wholesale purchases"`. Layer 1 strictly forbids fuzzy matching, so it downgraded the paraphrase to `Unclear` (`bm-07` false negative = 1). This is an intentional safety-over-recall tradeoff.
2. **Missing-Category Misses (3 / 54):**
   - `bm-05` (`Timeline or deadline`) and `bm-10` (`Budget or pricing`) appeared in `gaps` as `kind: 'unclear'` (anchored on `"before investors meet us"` and `"affordable"`) rather than `kind: 'missing'`.
   - `bm-11` (`Content and assets`) was omitted from the simulated proposal (`1` genuine miss).

## How to Reproduce

```bash
node benchmarks/run-benchmark.mjs
npx vitest run tests/benchmark.test.ts
```

Optional live run (requires running `npm run dev` with valid `.env.local` keys):

```bash
node benchmarks/run-benchmark.mjs --live --url=http://localhost:3000 --limit=5
```
