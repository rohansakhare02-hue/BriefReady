# BriefReady — Agent Instructions

## Project Direction
- Follow `docs/PLAN.md` as the approved Round 2 plan.
- Do not redesign the product or expand scope without asking.
- Build one milestone at a time.

## Core Principle
**AI proposes; code validates; user reviews.**

- Never silently convert assumptions into confirmed requirements.
- Clearly distinguish client-stated facts, unclear wording, and missing decisions.
- Use exact trust language:
  - “Quote found in request”
  - “Possible consequence”
  - “Possible conflict”
  - “X of Y key decisions confirmed”
  - “Draft. Requires client review.”
- Missing information is not a client-stated requirement.
- Label fallback output: “Sample output, not a live AI analysis.”

## Technology Stack
- Next.js App Router
- TypeScript
- Tailwind CSS
- Zod
- Vitest
- Vercel

## Security
- Keep API keys in `.env.local`.
- Never expose keys in client code, logs, or committed files.
- Maintain `.env.example`.

## Development Rules
- Complete only the requested milestone.
- Avoid unnecessary dependencies, refactoring, and extra features.
- Before editing, provide a brief 5-line implementation plan.
- After editing, report changed files and what was completed.
- Do not claim a feature, test, or deployment works unless verified.
- Do not run long browser-validation loops.
- Ask the user to run tests and the development server locally.

## Round 2 Scope
Follow the must-have features and acceptance criteria in `docs/PLAN.md`.
Do not start Round 3 features unless explicitly requested.