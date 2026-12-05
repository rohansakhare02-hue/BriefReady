# BriefReady Demo Guide (CodeCrafters India 2026 — Team SANKALP)

**Positioning:** BriefReady helps freelancers understand what the client actually said before they start building.  
**Core principle:** **AI proposes. Code validates. User reviews.**

## 1. The Problem BriefReady Solves
Clients send vague, incomplete messages (`"clean, modern"`, `"ASAP"`, `"like Zomato"`). Generic AI brief generators turn assumptions into confident-sounding specs, causing scope creep, missed expectations, and rework.

## 2. The Evidence-First Approach
- **Layer 1 (Deterministic Code):** Every `Confirmed` requirement must have a verbatim quote located in the original request by character-offset matching (`lib/evidence.ts`). Unmatched quotes are automatically downgraded to `Unclear`.
- **Layer 2 (Semantic Verification):** Quote-matched claims undergo a second AI check to verify whether the quote supports the claim without overclaiming. If unavailable or unsupported, BriefReady never silently treats an item as verified.
- **Deterministic Rules:** Gap priorities (`High` / `Medium` / `Low`), decision counts, and the 2-distinct-phrase conflict guard run in plain server-side TypeScript.

## 3. Walkthrough Using a Messy Client Request
1. Open BriefReady (`npm run dev` -> `http://localhost:3000`).
2. Click **Try the messy demo** (runs the live analysis flow on a realistic vague request) or **Load sample result** (instant offline fixture clearly labeled `"Sample output, not a live AI analysis."`).
3. Observe the collapsed input bar and the **40/60 split-screen Evidence Lens** (`Original request` sticky on the left, `Decisions & evidence` on the right).

## 4. Confirmed, Unclear, and Missing Results
- **Confirmed:** Explicitly stated by the client with a matching source quote. Click **Highlight in request** to scroll to and animate the exact text.
- **Unclear:** Ambiguous wording or items downgraded by Layer 1 / Layer 2 validation.
- **Missing:** Unstated decisions derived from gaps (`kind: 'missing'`), collapsed by default with category + question first and consequences inside details.

## 5. Trust Check & Validator Log
- **Trust Check** displays both layers: `Quote exists: M/N | Meaning supported: S/N | K downgraded`.
- Expand **Validator Log** in the left panel to inspect every quote match, downgrade, stripped missing-gap phrase, and dropped ungrounded conflict.
- Use **Ask these first** + **Copy message** in the left panel to send top-priority clarification questions immediately.

## 6. Client Review and Sign-Off
1. Scroll to **Client review & sign-off**.
2. Notice all items start as `Pending` (BriefReady never auto-approves).
3. Mark items as **Confirm** or **Correct** with optional notes, enter the reviewer's name, check the explicit approval box, and click **Submit client sign-off** to create a timestamped approval record.
4. Export via **Export Markdown (.md)** or **Copy WhatsApp/Email**.

## 7. Scope Drift Radar
1. Once a brief is explicitly approved, **Scope Drift Radar** unlocks below.
2. Paste a new follow-up client message (or click **Fill follow-up example**) and run **Compare with Approved Brief** (or **Load sample drift result**).
3. Review **Added**, **Changed**, and **Removed** items with supporting quotes from both the approved brief and the new message, accept or reject each change without mutating the approved brief, and copy the generated change-request reply.

## 8. Benchmark Results & Honest Limitations
- **Offline deterministic benchmark (`benchmarks/RESULTS.md`):** Across 16 messy hand-labeled requests with noisy AI proposals, BriefReady caught **9 / 45 (20%)** unverified `Confirmed` claims (leaving **0** unvalidated `Confirmed` items), logged **11** validator catches, and surfaced a conservative verbatim tradeoff (`2 / 38` false negatives on paraphrased/overclaimed items).
- **Limitations:** No database or authentication (review state lives in the active browser session), live AI quality and Layer 2 latency depend on external provider quota, and AI semantic checks remain advisory alongside human review.
