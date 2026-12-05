# BriefReady

Evidence-backed project clarification tool for freelancers and service providers.

**Core principle:** AI proposes; code validates; user reviews.

## Features (Round 2)

- **Core clarification workflow:** Paste a client request, run AI analysis, review requirements, edit the draft brief/checklist/questions, and copy for client review.
- **Evidence Lens:** Every `Confirmed` requirement requires an exact quote located in the original request by deterministic code (`lib/evidence.ts`). Unmatched quotes are downgraded to `Unclear` and flagged for review.
- **Scope Gap Report:** Missing and unclear decisions are prioritized with rule-based severity (`High`, `Medium`, `Low`), explanations, possible consequences, and phrase highlighting when present in the request.
- **Decision count:** Transparent `X of Y key decisions confirmed` summary instead of an arbitrary readiness percentage.
- **Example presets, client-ready message & conflict flags:** Three one-click example requests, an editable WhatsApp/email clarification message template, and cautious `Possible conflict` flags.
- **Resilience & labeled demo fallback:** Typed error handling (`EMPTY_INPUT`, `TOO_LONG`, `AUTH`, `RATE_LIMIT`, `TIMEOUT`, `BAD_AI_OUTPUT`), one retry on malformed JSON/schema output, and an explicit `Load sample result` fallback clearly labeled `"Sample output, not a live AI analysis."`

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

3. Run tests:

   ```bash
   npm test
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Build for production:

   ```bash
   npm run build
   ```
