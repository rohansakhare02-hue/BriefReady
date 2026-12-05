# BriefReady — Round 2 Final Polish Progress

## Checkpoint Checklist

- [x] **Checkpoint 1 — Inspect and stabilise:** Inspected workspace, Git status, docs, live AI configuration, and existing components/tests; ran `npm test`, `npm run lint`, and `npm run build`.
- [ ] **Checkpoint 2 — Trust and data correctness:**
  - [ ] Add pipeline `trustCheck` fields (`N` AI-confirmed, `M` quote-found, `K` downgraded; `N = M + K`, computed for both live and sample modes).
  - [ ] Harden prompt-injection resistance and Gemini/OpenAI error mapping (including HTTP 400 `API_KEY_INVALID` -> `AUTH` and `models/` prefix normalization).
  - [ ] Tighten Possible Conflict prompt + add deterministic guard (keep only if at least 2 distinct phrases are located in the original request).
  - [ ] Update `lib/demo.ts` sample fixture to include 1 deliberately unsupported quote (`K = 1`) and a genuinely incompatible conflict example.
  - [ ] Expand unit/pipeline tests (Trust Check `N/M/K` incl. `K=0` and empty result, conflict 2-phrase guard, prompt-injection treated as client data, empty/vague requests, sample vs. live labeling).
- [ ] **Checkpoint 3 — UI and workflow polish:**
  - [ ] Add top summary row (`Confirmed | Unclear | Missing`), `"Ask these first"` (top 3 highest-priority questions), and Trust Check panel with required note.
  - [ ] Build split-screen Evidence Lens (left sticky original request with all evidence + vague-phrase highlights visible by default + non-color-only legend; right Confirmed / Unclear / Missing + related questions; remove duplicate original-request panel; mobile stack without overflow).
  - [ ] Move Possible Conflicts below Scope Gap Report with required wording (`"Possible conflict. Review with the client. This may not be a real conflict."`).
  - [ ] Order client clarification message by priority and format Copy Full Brief with structured evidence sections (omitting unsupported sections or marking `"requires clarification"`).
  - [ ] Add tests for priority-ordered client message and Copy Full Brief formatting; perform one desktop + ~390px mobile visual inspection pass.
- [ ] **Checkpoint 4 — Release preparation:**
  - [ ] Optional item I (`"Marked answered by you."`) only if explicitly requested.
  - [ ] Full `npm test`, `npm run lint`, `npm run build`, and final visual check.
  - [ ] Update `README.md` (setup, env vars, honest limitations, `Planned for Round 3` note), Vercel readiness notes, and honest Plan vs. Built report.

## Checkpoint 1 Inspection Findings

1. **Documentation filenames:**
   - `docs/AGENTS.md` and `docs/PLAN.md` are present.
   - `docs/PRODUCT_OVERVIEW.md.txt` exists with a `.txt` suffix rather than `docs/PRODUCT_OVERVIEW.md` (preserved untouched per rule 1).
   - Root `AGENTS.md` is the Next.js generated rule block; BriefReady project rules are in `docs/AGENTS.md`.
2. **Git status:**
   - There is no `.git` repository inside `BriefReady` itself; `git status` resolves to a parent directory (`C:\Users\HP`) with no commits. No Git commit was run to avoid touching parent user files.
3. **Live AI configuration (`Section 7`):**
   - `.env.local` does not exist in `BriefReady` yet (explaining why live requests hit `AUTH` / 503).
   - `lib/ai/provider.ts` reads `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY` server-side only and supports `gemini`, `openai`, and `stub`.
   - Minor code issue spotted for Checkpoint 2: `lib/ai/gemini.ts` maps HTTP `401`/`403` to `AUTH`, whereas Google Generative Language API can return HTTP `400` (`API_KEY_INVALID`) for invalid keys, and `encodeURIComponent(model)` will fail if `AI_MODEL` includes a `models/` prefix.
4. **Existing working functionality (preserved):**
   - `lib/schema.ts`, `lib/evidence.ts`, `lib/gaps.ts`, `lib/analysis.ts`, `lib/errors.ts`, `app/api/analyze/route.ts`, `app/page.tsx`, `components/*`, and 5 Vitest test suites (28 tests).

## Verification Results (Checkpoint 1)

- `npm test`: **28 passed** across 5 test files (`evidence.test.ts`: 9, `gaps.test.ts`: 3, `schema.test.ts`: 4, `analysis.test.ts`: 6, `api.test.ts`: 6).
- `npm run lint`: **passed** (0 errors, 0 warnings).
- `npm run build`: **passed** (`next build` compiled, type-checked, and generated `/` and `/api/analyze`; ran outside sandbox after transient Windows `EPERM` on `.next\build\chunks`).

## Files Changed in Checkpoint 1

- Created `docs/PROGRESS.md`.

## Remaining Tasks & Exact Next Action

- **Next action:** Run **Checkpoint 2 (Trust and data correctness)** when requested by the user.
