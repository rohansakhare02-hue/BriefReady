# BriefReady

Evidence-backed project clarification tool for freelancers and service providers.

**Product promise:** "Know what the client actually said before you start building."

**Core principle:** AI proposes. Code validates. User reviews.

## Features (Round 2)

- **Core clarification workflow:** Paste a client request, run AI analysis, review Confirmed / Unclear / Missing decisions, edit the draft brief, deliverables checklist, and clarification questions, and copy for client review.
- **Evidence Lens (40/60 split view):** Displays the original client request with highlighted source quotes and vague phrases alongside the structured decisions panel. Every `Confirmed` requirement requires an exact quote located in the original request by deterministic code (`lib/evidence.ts`); unmatched quotes are downgraded to `Unclear` and flagged for review.
- **Trust Check & Validator Log:** Reports both validation layers using computed counts (`"Quote exists: M/N | Meaning supported: S/N | K downgraded"`) plus a collapsed **Validator Log** showing every deterministic quote match, downgrade, semantic downgrade, stripped missing-gap phrase, and dropped ungrounded conflict.
  - **Quote exists** means the quoted text was located verbatim (after deterministic normalization) in the original client request.
  - **Meaning supported** means the second AI verification step judged the located quote to support the requirement claim.
  - **Important:** AI semantic verification is an extra check, not a guarantee of correctness. If the second verification check fails or is unavailable, BriefReady explicitly marks semantic verification as unavailable rather than treating items as verified.
- **Ask these first & Scope Gap Report:** Surfaces the top 3 highest-priority questions at the top without duplicating them across `Missing` and `Scope Gap Report`. Gaps are prioritized deterministically (`High`, `Medium`, `Low`) with explanations and `Possible consequence` notes.
- **Possible conflict detection:** Cautiously flags genuinely incompatible statements only when at least two distinct phrases are located in the original request (`"Possible conflict. Review with the client. This may not be a real conflict."`).
- **Client-ready message & Full brief with evidence:** Priority-ordered WhatsApp/email clarification template and a clean copyable brief including supporting source quotes while omitting unsupported sections.
- **Resilience & labeled demo fallback:** Typed errors (`EMPTY_INPUT`, `TOO_LONG`, `AUTH`, `RATE_LIMIT`, `OVERLOADED`, `TIMEOUT`, `BAD_AI_OUTPUT`), optional `AI_FALLBACK_MODEL` on `OVERLOADED` (503), single automatic retry on malformed JSON/schema output, and an explicit `Load sample result` button clearly labeled `"Sample output, not a live AI analysis."`

- **Client review & sign-off:** Explicit client confirmation/correction workflow per decision, pending counts, client comments, timestamped approval record (never auto-approved), Markdown (`.md`) download, and copyable WhatsApp/email summary.
- **Scope Drift Radar:** Compares a new client message against an explicitly approved brief to flag `Added`, `Changed`, and `Removed` items with `validateEvidence()` quote checks from both sources, user accept/reject controls, and an editable change-request reply.
- **Measured Proof Benchmark (`benchmarks/`):** 16 hand-labeled messy client requests with labeling guide ([LABELING_GUIDE.md](file:///c:/Users/HP/OneDrive/Desktop/BriefReady/benchmarks/LABELING_GUIDE.md)), deterministic/live runner ([run-benchmark.mjs](file:///c:/Users/HP/OneDrive/Desktop/BriefReady/benchmarks/run-benchmark.mjs)), and honest results ([RESULTS.md](file:///c:/Users/HP/OneDrive/Desktop/BriefReady/benchmarks/RESULTS.md)).
- **Demo Guide:** Step-by-step walkthrough in [docs/DEMO_GUIDE.md](file:///c:/Users/HP/OneDrive/Desktop/BriefReady/docs/DEMO_GUIDE.md).

## Implemented / Tested / Planned Status

| Area | Status | Notes |
| --- | --- | --- |
| Strict Zod schema, single malformed-output retry, typed errors (`OVERLOADED`, `AI_FALLBACK_MODEL`), `Load sample result` | Implemented & Tested | 47 Vitest tests pass across 10 files; live `/api/analyze` verified locally |
| Deterministic evidence matching (`lib/evidence.ts`), `Confirmed -> Unclear` downgrade, visible **Validator Log** | Implemented & Tested | 9 normalization/offset tests + pipeline & API tests pass |
| Compact 40/60 Evidence Lens, top-3 questions, deduplicated Gaps, Client message & Full brief copy, `"Try the messy demo"` | Implemented & Tested (code/formatter) | Live interactive Chrome visual review not yet executed (`DevToolsActivePort` unavailable) |
| Second AI semantic verification layer (`supported` / `unsupported` / `ambiguous`, safe `unavailable` fallback) | Implemented & Tested (mocked) | Live test observed safe `semanticLayerStatus=unavailable` fallback preserving Layer 1 (`5/5`) |
| Phase 4 Benchmark (`benchmarks/dataset.json`, `run-benchmark.mjs`, `RESULTS.md`) | Implemented & Tested (offline deterministic) | 16 cases: 0/36 invented Confirmed vs 9/45 baseline; live 16-case sweep not run to preserve quota |
| Phase 5 Client Review & Sign-Off (session-scoped review, timestamped approval, `.md` & WhatsApp/email export) | Implemented & Tested | No database/auth/public share URLs; session-scoped by design |
| Phase 6 Scope Drift Radar (`/api/drift`, quote checks against approved brief & new message, change reply) | Implemented & Tested | Mocked unit tests + live `/api/drift` probe (`2/2` verified new quotes) passed |
| Persistent database, user authentication, shareable external client URLs, PDF generation, project-type templates | Planned | Excluded in current DB-free / auth-free architecture |

## AI Tools Disclosure

- BriefReady uses a configurable server-side LLM provider (`AI_PROVIDER=gemini` or `AI_PROVIDER=openai`) via `POST /api/analyze`: first to propose structured requirements, scope gaps, draft brief text, deliverables, clarification questions, and possible conflicts, and second (when `Confirmed` quotes exist in the request) to check whether each matched quote semantically supports its requirement claim.
- All deterministic trust decisions—quote location, Layer 1 `Confirmed -> Unclear` downgrades (which the second AI check can never override), conflict phrase checks, gap priorities, decision counts, and Validator Log entries—are computed in server-side TypeScript.
- Development assistance in this workspace used Antigravity AI coding agents under human review and test verification.

## Tech Stack

- Next.js (App Router) + TypeScript
- Tailwind CSS
- Zod
- Vitest

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example` and configure your server-side AI provider:

   ```bash
   cp .env.example .env.local
   ```

   Environment variables in `.env.local` (never commit `.env.local`):

   - `AI_PROVIDER`: `gemini` or `openai` (defaults to `gemini`)
   - `AI_MODEL`: optional model override (defaults to `gemini-2.5-flash` for Gemini, `gpt-4o-mini` for OpenAI)
   - `AI_FALLBACK_MODEL`: optional fallback model on the same provider used once if the primary model returns `OVERLOADED` (503)
   - `AI_API_KEY`: your provider API key (server-side only)

   > Restart `npm run dev` after editing `.env.local`.

3. Run tests, lint, and build:

   ```bash
   npm test
   npm run lint
   npm run build
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

## Vercel Deployment

1. Push the repository to GitHub (`.gitignore` excludes `.env*` while keeping `.env.example`).
2. Import the project into Vercel (standard Next.js App Router build; `POST /api/analyze` exports `maxDuration = 30`).
3. Add `AI_PROVIDER`, `AI_MODEL`, optional `AI_FALLBACK_MODEL`, and `AI_API_KEY` in Vercel Project Settings → Environment Variables.
4. Deploy and test the live URL in an incognito window.

## Honest Limitations

- No database, user accounts, or persistent saved briefs (review and approval state lives in the active browser session and exports to Markdown or text rather than public URLs).
- Live AI output quality and Layer 2 latency depend on the configured external provider and quota; if unavailable, the app preserves safe fallbacks (`semanticLayerStatus: 'unavailable'` or clearly labeled `"Sample output, not a live AI analysis."`).
- Automated tests and the 16-case benchmark use mocked/simulated AI responses; real provider behavior requires a valid key in `.env.local`.
- AI semantic verification is not a guarantee of correctness; human freelancer and client review remain required.
- PDF export is omitted in favor of reliable `.md` download and copyable WhatsApp/email summaries.

## Planned (Future Persistence & Multi-User Expansion)

- **Database & Authenticated Client Share Links:** Persist approved briefs with token-protected review URLs for asynchronous client sign-off.
- **Project-Specific Intelligence:** Tailored checklists and domain questions for website, e-commerce, and mobile app workflows.
- **PDF Export:** Dedicated formatted PDF generation once persistence is introduced.
