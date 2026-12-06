# BriefReady — Initial Browser QA Report (`http://localhost:3000`)

**Date:** 2026-12-06  
**Scope:** Real browser interaction following `docs/DEMO_GUIDE.md` at desktop (`1280x800`) and mobile (`390x844`) widths, performed prior to any code fixes.

## Summary
- **Live AI APIs:** Both `POST /api/analyze` (`Try the messy demo`) and `POST /api/drift` (`Compare with Approved Brief`) returned **HTTP 200**.
- **Console / Network Errors:** **0 console errors** and **0 failed network requests** across the full session.
- **Horizontal Overflow (`scrollWidth <= innerWidth`):**
  - Desktop (`1280x800`): Initial landing `1280 <= 1280`; analyzed view `1265 <= 1280` (**PASS**).
  - Mobile (`390x844`): Visual inspection of full-page and viewport screenshots showed zero horizontal scrollbar and zero page-level overflow (**PASS visually**; numeric `evaluate_script` was not available after a permission denial midway through the run).

## Passed Tests
1. **Initial Load & Branding:** `/briefready-logo.png?v=2` rendered crisply with `mix-blend-multiply` and transparent background (no white box); pill `"AI proposes · Code validates · User reviews"`, tagline, example buttons, textarea (`0 / 8,000 chars`), `"Analyze Request"`, `"Try the messy demo"`, and `"Load sample result"` all worked.
2. **Messy Demo Live AI Analysis:** `"Try the messy demo"` called `POST /api/analyze` (`200 OK`) and returned a live analysis (`Quote exists: 4/4 | Meaning supported: 4/4 | 0 downgraded`, `Validator Log: 0 caught · 11 matched`).
3. **40/60 Sticky Split-Screen Evidence Lens & Navigation:** Desktop left panel (`455.2px`, 40%) stayed `sticky` at `top: 16px`; right panel (`682.8px`, 60%) switched `All`, `Confirmed`, `Unclear`, and `Missing` tabs; collapsed `"Edit request"` bar re-expanded the textarea; Missing cards expanded; `"Highlight in request"` highlighted and focused the quote; `"Additional Scope Gap Details"` expanded; `"Possible conflict (1)"` verified on sample mode.
4. **Editing & Copy Actions:** Keyboard typing in Draft Project Objective, adding a deliverable item, adding a clarification question, `"Sync from questions"`, `"Copy message"` (`Copied message!`), and `"Copy full brief with evidence"` (`Copied brief!`) all worked.
5. **Client Review & Sign-Off:** Items started `Pending` with Scope Drift Radar locked; confirming/correcting items updated counts (`1 Client-confirmed | 1 Corrected | 5 Pending`); `"Client preview"` toggled cleanly; empty sign-off triggered `"Reviewer name is required before signing off."`; explicit sign-off recorded `"Approved by Maya Lin (Wellness Studio)"` with timestamp and unlocked Scope Drift Radar; `"Export Markdown (.md)"` and `"Copy WhatsApp/Email"` (`Copied summary!`) worked.
6. **Scope Drift Radar:** `"Fill follow-up example"` and `"Compare with Approved Brief"` (`POST /api/drift` `200 OK`) returned verified quotes from both `"Approved brief"` and `"New message"`; Accept/Reject buttons updated the `"Suggested change-request reply"`; `"Copy change reply"` showed `Copied reply!`.
7. **Mobile Single-Column Layout (`390x844`):** `Original request`, `Trust Check`, and `Ask these first` stacked cleanly above `Decisions & evidence` with no sticky overlap, and the header logo/pill fit within 390px.

## Bugs Found (Prior to Fixes)

1. **[Medium] Mobile (`390px`): Unclear card titles squeezed/clipped next to long status badges (`components/RequirementList.tsx`)**
   - **Repro:** At `390x844`, click `"Load sample result"` and view `Decisions & evidence -> UNCLEAR (3)`.
   - **Observed:** `min-w-0 flex-1` beside wide badge pills (`? Unclear` + `Meaning unsupported, moved to Unclear`) compressed requirement titles into a ~1-word narrow column.
   - **Recommended Fix:** Stack requirement title above badges on narrow mobile (`flex-col sm:flex-row sm:items-start sm:justify-between`).

2. **[Medium] Mobile (`390px`): Collapsed `"Client request"` header bar text severely squeezed (`components/RequestInput.tsx`)**
   - **Repro:** At `390x844`, load any result and inspect the collapsed `"Client request"` bar.
   - **Observed:** `"Client request (176 chars) Hi! ..."` was squeezed into a narrow column next to `"Edit request"`, `"Try the messy demo"`, and `"Reset"`.
   - **Recommended Fix:** Stack the preview text above the action buttons below `sm` (`flex-col sm:flex-row sm:items-center sm:justify-between`).

3. **[Low] Tab count consistency (`All (6)` vs `Confirmed (4) + Missing (3)`) & top `"Draft"` banner after explicit sign-off (`components/RequirementList.tsx`, `components/ResultsView.tsx`)**
   - **Repro:** Load messy demo (`All (6)` tab shows `6` while `Missing (3)` reflects total missing including 1 item shown only in `Ask these first`); submit explicit client sign-off and note top banner still reads `"Draft. Requires client review."`.
   - **Recommended Fix:** Display the tab's actual filtered count `Missing (${remainingMissing.length})` so `All` equals `Confirmed + Unclear + Missing` inside the panel, and update the top status banner to reflect explicit client sign-off once `approvedRecord` is created.

4. **[Low / Tooling Note] Programmatic DOM `.value` `fill()` on Draft Project Objective did not trigger React `onChange` (real keyboard `type_text` worked).**

---

## Fixes Applied After Initial Report
- `components/RequestInput.tsx`: Stacked the collapsed `"Client request"` preview above the action buttons below `sm` (`flex-col sm:flex-row`) so mobile `390px` does not squeeze the label/preview.
- `components/RequirementList.tsx`: Stacked requirement titles and Missing summaries above badge pills below `sm` (`flex-col sm:flex-row`) so `390px` cards never clip/squeeze long titles, and aligned the `Missing` tab count with `remainingMissing.length` so `All` equals `Confirmed + Unclear + Missing` inside the panel.
- `components/ResultsView.tsx`: Updated the top status banner to switch from `"Draft. Requires client review."` to `"Approved by {reviewerName}"` once explicit client sign-off is submitted.

## Post-Fix Verification
- `npm test`: **47 passed** across 10 files.
- `npm run lint`: **Passed** (0 errors, 0 warnings).
- `npm run build`: **Passed** (`next build` compiled and passed TypeScript checks; ran outside sandbox after transient Windows `EPERM` on `.next`).
- **Note:** Post-fix `390px` browser visual re-check of the 3 UI fixes has not been re-run in Chrome yet; please inspect quickly after `npm run dev`.
