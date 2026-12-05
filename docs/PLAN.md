BriefReady Round 2: Build Plan and Feature Specification
Team SANKALP | CodeCrafters India 2026 | Status: architecture approved, no code written yet
1. Product identity
BriefReady is an evidence-backed project clarification tool. It helps a freelancer understand what a client actually said, what is unclear, and what must be decided before development begins.
What it is not: a generic AI chatbot or a brief generator that sounds confident. The AI proposes; the code checks and decides.
One-line pitch: Paste a vague client request and get a trust-checked brief, the decisions still missing, and a message ready to send back to the client.
2. Rubric map (100 points)
Criterion	Pts	How this plan earns it
Core workflow end to end	30	One continuous journey: paste, analyze, review, edit, copy. No dead controls. Deployed link tested in incognito.
Technical depth and reliability	25	Real AI call, Zod-validated structured output, separate evidence validator, rule-based priority, typed errors, about 10+ tests.
Progress against Round 1 plan	20	Plan vs. Built table with honest status labels and justified changes.
Three Round 3 improvements	15	Client review and approval, conflict and scope-change detection, project-type intelligence, each with acceptance tests.
Usability so far	10	Clear first screen, examples, loading and error states, one honest outside-user test.
3. Approved scope
Must-have (build first)
1.	Core workflow: client request, analysis, brief, checklist, clarification questions, edit and copy.
2.	Evidence Lens: quote highlighting plus code validation and tests.
3.	Scope Gap Report: ranked gaps with phrase highlighting linked to the original request.
Only after the core is tested 4. Example request buttons. 5. Client-ready clarification message (template, no extra AI call). 6. Possible contradiction flags.
Round 3 (planned, not built in Round 2)
•	Project-type detection and tailored workflows.
•	Client review and approval.
•	Conflict and scope-change detection.
Explicitly out of scope: streaming, authentication, database, payments, PDF export, component library, readiness percentages, chat interface.
4. Honesty and labeling rules
These are product rules and they appear in the UI exactly as written.
•	Use "Quote found in request", never "Verified." Presence of a quote is not proof the interpretation is right.
•	Use "Possible consequence" for AI-generated consequences.
•	Use "Possible conflict" for contradiction flags, never "Error."
•	Show "X of Y key decisions confirmed", never a readiness percentage.
•	A persistent banner: "Draft. Requires client review."
•	Never treat an AI assumption as a client-stated requirement.
•	Sample output is always labeled "Sample output, not a live AI analysis."
•	Do not claim features, test results, or deployment status that have not been personally verified.
5. Status definitions
Status	Meaning	Needs a quote?	Where it appears
Confirmed	Explicitly supported by the request.	Yes, and the code must find it in the original text.	Requirements list with Evidence Lens.
Unclear	Mentioned, but ambiguous or insufficiently specified. Also where unsupported Confirmed items are downgraded.	Optional	Requirements list.
Missing	An important decision is absent from the request. Treated as a gap, not a client-stated requirement.	No	Scope Gap Report, labeled "Not mentioned in request."
The AI must not invent values (for example, a budget) for Missing items.
6. User journey
1.	Open BriefReady. The first screen states what it does in one sentence.
2.	Paste a client request (or click an example, once built).
3.	Click Analyze Request. A loading state says analysis is running.
4.	See the result: decision count, Requirements (Confirmed and Unclear), Scope Gap Report.
5.	Click a Confirmed item to highlight its quote in the original text.
6.	Read the draft brief, deliverables checklist, and prioritized client questions.
7.	Edit the brief, checklist, and questions.
8.	Click Copy to use the brief outside the app.
9.	Click Reset or analyze another request.
7. Architecture
Stack: Next.js (App Router), TypeScript, Tailwind CSS, Zod, Vitest, Vercel. No database.
Data flow:
Browser, then POST /api/analyze, then input validation, then callModel(), then JSON parse, then Zod, then validateEvidence(), then buildGaps(), then counts, then response.
All trust logic lives server-side in plain TypeScript. The UI only renders and edits.
Project structure
briefready/
  app/
    page.tsx                 single page: input and results
    layout.tsx
    api/analyze/route.ts     thin: validate input, call analysis, map errors
  components/
    RequestInput.tsx         textarea, Analyze, Reset
    ResultsView.tsx          sections and decision count
    RequirementList.tsx      Confirmed / Unclear
    SourceText.tsx           original text with highlights
    GapReport.tsx            ranked gaps
    EditableBrief.tsx        brief, checklist, questions, edit, copy
  lib/
    schema.ts                Zod schemas and TS types (the contract)
    prompt.ts                system prompt and JSON instructions
    analysis.ts              pipeline orchestration
    evidence.ts              validateEvidence()
    gaps.ts                  priority rules and counts
    errors.ts                typed error codes and user messages
    demo.ts                  labeled sample fixture
    ai/provider.ts           callModel() interface
    ai/<provider>.ts         one adapter
  tests/
    evidence.test.ts  schema.test.ts  gaps.test.ts  analysis.test.ts  api.test.ts
  .env.example
  README.md
State management is React useState only.
8. Data contract
The AI returns one JSON object:
•	requirements[]: { id, text, status: confirmed | unclear, quote?, reason }
•	gaps[]: { id, question, category, phrase?, consequence, kind: missing | unclear }
•	brief: string (draft summary)
•	checklist[]: { item, inferred: boolean }
•	questions[]: { text, gapId? }
•	contradictions[] (only once feature 6 is built): { description, phrases[] }
Code adds after validation:
•	quoteFound, start, end per requirement (offsets into the original text)
•	downgraded flag and note for unsupported Confirmed items
•	priority and priorityReason per gap (from rules, never from the AI)
•	Decision counts: confirmed vs. total key decisions
•	source: live | sample
9. Pipeline (lib/analysis.ts)
1.	Receive the original request text.
2.	Call the provider wrapper with the prompt.
3.	Strip code fences and parse JSON. If parsing or Zod fails, retry once. If it fails again, return BAD_AI_OUTPUT.
4.	For each Confirmed requirement, run validateEvidence(). No quote or no match means downgrade to Unclear and flag "Quote not found in request, needs review."
5.	For each gap with a phrase, locate it with the same validator. If not found, keep the gap without a highlight.
6.	Run buildGaps() to assign priority and reason from rules and sort.
7.	Compute counts.
8.	Return the result.
10. Evidence validator (lib/evidence.ts)
Goal: find a quote in the original text and return offsets that point into the original string, so highlighting never selects the wrong text.
Method:
1.	Walk the original text and build a normalized string plus an index map (normalized index to original index).
2.	Normalize: collapse runs of whitespace to one space, lowercase, convert smart quotes and dashes to plain forms, trim.
3.	Normalize the quote the same way.
4.	Exact substring search in the normalized text.
5.	Map the match back through the index map to start and end in the original.
6.	Return { found, start, end }.
Rules:
•	No fuzzy matching. A quote that materially differs from the source is not found.
•	Repeated phrases: first match wins.
•	Empty or whitespace-only quote is not found.
Required tests:
•	Exact match.
•	Different case.
•	Double spaces and newlines in the source.
•	Smart vs. straight quotes and apostrophes.
•	Fabricated quote returns not found.
•	Altered quote (one word changed) returns not found.
•	Empty quote returns not found.
•	Repeated phrase returns the first occurrence.
•	Offset check: original.slice(start, end) matches the quote when compared after normalization.
11. Scope Gap Report and priority rules (lib/gaps.ts)
The AI suggests a category and a consequence. Code assigns priority.
Category	Priority	Reason shown
Budget or pricing	High	Cost decisions drive the whole project.
Timeline or deadline	High	Unclear deadlines cause missed expectations.
Platform or device	High	Platform choice changes the build.
Integrations or third-party services	High	External dependencies add scope and risk.
Reference product ("like X")	High	Reference products hide a large feature set.
Core features or scope	High	Undefined scope is the main source of rework.
Users and roles	Medium	Affects permissions and flows.
Design and branding	Medium	Subjective, needs examples.
Content and assets	Medium	Who provides content affects the schedule.
Hosting and maintenance	Medium	Often assumed, rarely discussed.
Anything else	Low	Worth confirming, lower impact.
Display per gap: priority badge (text label, not color alone), question, "Possible consequence: ...", and "Not mentioned in request" for Missing items. If a phrase was located, show it highlighted in the original text and link the gap to it.
Decision count: "X of Y key decisions confirmed," computed from final statuses.
Ambiguity highlighting is folded into this report. Each Unclear gap points to the vague phrase (for example "urgent," "simple," "like Zomato") using the same validator.
12. Error handling and reliability
Code	Trigger	User message and action
EMPTY_INPUT	Empty or whitespace-only input	Ask the user to paste a request.
TOO_LONG	More than 8,000 characters	Ask the user to shorten it.
AUTH	Missing or invalid key	Service not configured. Offer the sample result.
RATE_LIMIT	Provider quota	Try again shortly. Manual retry. Offer sample.
TIMEOUT	No response in 25 seconds	Retry button.
BAD_AI_OUTPUT	Malformed output after one retry	Retry button.
UNKNOWN	Anything else	Generic message and retry.
Rules:
•	One automatic retry for malformed output only. No automatic retry on auth, quota, or rate-limit errors.
•	Analyze button is disabled while loading to prevent repeated clicks.
•	A request with no clear requirements still returns a valid result with Missing and Unclear items and a clear message.
•	The API key is read only in the route via process.env. It is never sent to the browser, never committed, and request text is not logged.
13. Demo fallback
lib/demo.ts holds one fixture result run through the same validator and gap rules. It is loaded only by an explicit Load sample result button (also suggested on provider errors). A persistent banner reads: "Sample output, not a live AI analysis."
14. UI plan
•	First screen: one-sentence description, large textarea with a realistic example placeholder, primary Analyze Request button.
•	Loading: message such as "Analyzing your request..." with the button disabled.
•	Results order: draft banner, decision count, Requirements with Evidence Lens, Scope Gap Report, Draft brief, Deliverables checklist (inferred items labeled "Suggested"), Client questions.
•	Source panel: original request with highlights; clicking a requirement or gap scrolls to and highlights its phrase.
•	Evidence badge: "Quote found in request" or "Quote not found, moved to Unclear."
•	Actions: Edit (brief, checklist, questions are editable), Copy with confirmation, Reset.
•	Accessibility: status shown with text labels and icons, not color alone.
15. Test plan
Target: at least 10 meaningful tests, run with Vitest.
•	Evidence validator: nine cases listed in section 10.
•	Schema: valid result passes; missing fields, wrong status value, and non-JSON are rejected.
•	Pipeline: fabricated quote on a Confirmed item is downgraded to Unclear; Missing items never carry a quote.
•	Gaps: category to priority mapping, sorting, and decision count.
•	API route (with the provider mocked): empty input, over-length input, auth error, timeout, malformed output with one retry then failure.
•	Contradiction flags (after feature 6): a request with conflicting statements produces a "Possible conflict"; a normal large request does not.
Manual test cases: vague request, detailed request, contradictory request, no clear requirements, very short input, very long input, Hinglish request (observe quality only, no promise of multilingual support), repeated Analyze clicks, edit then copy.
16. Build milestones
Each milestone is tested before the next begins.
#	Milestone	Done when
1	Scaffold, schema, provider wrapper, analysis skeleton, minimal API route	A real request returns parsed, Zod-valid JSON.
2	Evidence validator and tests	All validator tests pass, including offsets.
3	Core UI: input, results, brief, checklist, questions, edit, copy, loading and error states	Full journey works with a real result.
4	Evidence Lens UI	Clicking a Confirmed item highlights the exact source text.
5	Scope Gap Report with rules, counts, phrase highlights	Priorities and reasons are visible and explainable.
6	Edge-case and error tests, demo fallback	Bad key, timeout, malformed output, and retry all behave.
7	Example buttons, client message, contradiction flags	Each works and is labeled honestly.
8	Deploy, incognito test, outside-user test, README, Plan vs. Built, Round 3 plan	Fresh user completes the journey unassisted.
Scope freeze rule: after milestone 3, add a feature only if it improves the rubric and can be integrated and tested before the deadline.
17. Features 4 to 6 (after the core is tested)
•	Example buttons: three sample vague requests that fill the input. No extra AI call.
•	Client-ready message: a template that turns the prioritized questions into a WhatsApp or email-ready message. Editable and copyable. No extra AI call.
•	Possible contradiction flags: an extra field in the same AI response, shown as "Possible conflict" with the phrases highlighted. A large request is not automatically contradictory.
18. Setup requirements
•	Node 20 or newer, npm, Git, a Vercel account, one AI provider API key.
•	Scaffold: npx create-next-app@latest with TypeScript, Tailwind, App Router.
•	Dependencies: npm i zod and npm i -D vitest.
•	Environment variables in .env.local (listed in .env.example): AI_PROVIDER, AI_MODEL, AI_API_KEY.
•	.env.local must be in .gitignore. Set the same variables in Vercel project settings.
•	The build session used with Claude has no network access, so installs, real AI calls, and deployment run on the team's machine.
19. Risks and mitigations
Risk	Mitigation
Model returns invalid JSON or paraphrased quotes	Strict prompt, Zod, one retry, downgrade rule shown as a feature.
Provider quota or rate limit during judging	Swappable wrapper, backup key or model, labeled sample fallback.
Highlight offsets wrong after normalization	Index-map design and dedicated offset tests.
Over-polishing before core works	Milestone gating and scope freeze.
Vercel function timeout	Compact response, 25-second client timeout, appropriate maxDuration.
Overclaiming in the submission	Honesty rules in section 4 and the checklist in section 21.
Team integration gaps	One named owner for final integration and release.
20. Team ownership
Assign real names to each role. One person owns final integration and release.
Role	Responsibility
Frontend owner	Input, results, evidence display, editing, copy, states.
AI and backend owner	Route, prompt, schema, provider adapter, errors, secrets.
Validation and testing owner	Evidence validator, gap rules, test cases, test record.
Integration and release owner	Merge, deploy, README, PDF, links, final submission.
21. Judge-style acceptance checklist
Mark an item only when personally verified.
•	Live link opens without team help, including in incognito.
•	A judge can paste a request and start analysis unaided.
•	A real AI result appears, with no hardcoded response on the live path.
•	Confirmed, Unclear, and Missing are distinguishable by text labels.
•	Confirmed items show their source quote and the evidence badge.
•	A fabricated quote cannot remain Confirmed.
•	Scope Gap Report shows priority, reason, and "Possible consequence."
•	Brief, checklist, and questions can be edited, and Copy works after edits.
•	Loading, error, and retry states work.
•	Sample output, if shown, is clearly labeled.
•	No API key in the repository or browser bundle.
•	README setup works from a clean clone.
•	Tests pass and the results are recorded.
•	Plan vs. Built table matches what is actually deployed.
22. Outside-user usability test
1.	Ask one person outside the team to use the live app.
2.	Give only this instruction: "Use this request to prepare a brief for a client."
3.	Observe without coaching. Record where they hesitate and what they misunderstand.
4.	Fix the top issues and record what changed.
5.	Report the result honestly. Do not invent a successful outcome.
23. Plan vs. Built (template)
Fill in only with verified status at submission time.
Round 1 commitment	Evidence	Status
Paste client request	Working input field	To be reported
AI requirement extraction	Real API response	To be reported
Confirmed / Unclear / Missing	Visible categorized result	To be reported
Evidence quotes	Quote shown and checked against source	To be reported
Editable brief	User can modify output	To be reported
Deliverables checklist	Checklist in result	To be reported
Prioritized client questions	Questions visible	To be reported
Copy	Copy works	To be reported
AI review warning	Draft banner shown	To be reported
Scope Gap Report (added)	Ranked gaps with reasons	To be reported; explain as a justified addition
24. Round 3 commitments
1. Client review and approval
•	Problem: the freelancer has no recorded confirmation from the client.
•	Plan: a shareable review link where the client sees requirements, answers questions, and approves scope.
•	Dependencies: persistence (a database), unique share links, basic access control.
•	Acceptance test: a client opens a link, answers all questions, approves, and the freelancer sees a recorded decision and a clear status.
2. Conflict and scope-change detection
•	Problem: later client messages quietly change what was agreed.
•	Plan: compare a new message against the approved requirements and show old requirement, new statement, conflict or change, and required confirmation.
•	Dependencies: stored approved brief, the existing validator.
•	Acceptance test: given an approved brief and a new message that changes one requirement, the app flags exactly that change with both quotes and does not flag unrelated text.
3. Project-specific brief intelligence
•	Problem: generic questions miss what matters for a given project type.
•	Plan: detect Website, Mobile App, or E-commerce and tailor questions and checklists.
•	Dependencies: type templates, the existing prompt and schema.
•	Acceptance test: three sample requests of different types produce measurably different questions and checklists, each with items specific to its type.
Round 3 also includes the Resolve Loop idea (paste the client's reply and update the brief) as an optional stretch.
25. Open decisions
•	AI provider and model.
•	Whether code is written in the Claude session or on the team's machine.
•	Round 2 submission deadline, to confirm scope cuts.
•	Names for the four ownership roles.

## 26. Current Implementation Status (Phases 1–6)

| Capability | Status | Notes |
| --- | --- | --- |
| Core clarification workflow + Evidence Lens + Scope Gap Report | Implemented & Tested | Compact 40/60 sticky split view, deterministic quote matching & priority rules |
| Reliability (`OVERLOADED`, `AI_FALLBACK_MODEL`, single JSON retry, Validator Log) | Implemented & Tested | Verified across 47 Vitest tests + live `/api/analyze` probes |
| Second verification layer (semantic claim check + 2-layer Trust Check) | Implemented & Tested (mocked) | Safe `unavailable` fallback verified live when Layer 2 fails |
| Measured proof benchmark (`benchmarks/`) | Implemented & Tested (offline) | 16 hand-labeled messy requests (`0/36` invented Confirmed vs `9/45` baseline) |
| Client review & sign-off (session-scoped) + `.md` / WhatsApp exports | Implemented & Tested | Explicit approval required; no DB/auth/public links; PDF omitted |
| Scope Drift Radar (`/api/drift` + quote validation on both sources) | Implemented & Tested | Mocked unit tests + live `/api/drift` probe passed |
| Persistent DB, auth, shareable external links, project-type intelligence | Planned | Out of current scope without DB/auth |
