# SmartSpend — assignment status (2026-12-07)
Canonical status against the original nine-page SmartSpend Hiring Assignment, sections 1–12. Original rubric is unchanged. This is an evidence-based requirements review, not an awarded grade or unrestricted production certification. Historical stage reports retain their original dates. The public synthetic evaluator and authenticated main application are distinct deployments.

## Mandatory requirements (assignment pp. 2–5, 9)
Status key: **Implemented / verified** = demonstrated within stated synthetic or isolated scope; **Partial** = an implementation/evidence gap remains; **Pending** = not completed. Hosted evidence below is from the public synthetic evaluator unless expressly marked authenticated main.

| ID | Assignment area | Current status | Evidence | Remaining boundary |
|---|---|---|---|---|
| R01 / T01 | Multiple CSV, XLS/XLSX, PDF uploads; per-file status and errors | Implemented / verified | Seven original files, 462 hosted requests, 650 local requests; durable source chunks, retry, discard | Latest authenticated import and maximum/concurrent workload not exercised |
| R02 / T02 | Document type detection or user selection; account/card confirmation | Implemented / verified | Six synthetic accounts; bank, card and gateway fixture mappings; explicit user confirmation | Repeat browser override and ambiguous type tests in authenticated app |
| R03 / T03 | Schema-agnostic mapping; delimiter, sheet, date, sign, currency; fourth layout | Implemented / verified | Six example and four layout checks (10/10); parser 28/28; A–D mappings, XLS and XLSX, semicolon CSV | Arbitrary layouts, scanned PDFs and maximum resource bounds not guaranteed |
| R04 / T04 | Raw and normalized preview, processing and row issues before commit | Implemented / verified | Original/row preview hosted 9/9 including seven downloads; local normalization and invalid row review | Full latest authenticated correction/approval browser regression |
| R05 / T05 | Preserve original file, amount/narration and source row/page | Implemented / verified | Seven hosted original downloads SHA-256 matched; 228 linked approved sources, locator validation14/14 | Browser extraction is not independently re-extracted by server; exact physical locator/content proof limited |
| R06 / T06 | Common transaction model (pp.2–3) | Implemented / verified at tested scope | Stable IDs, date/raw date text, narration, merchant, signed exact minor units, ISO currency, economic type, category, payment method, masked account, reference, original document/locator, review state; 16 currency precision cases | Confidence evidence/review flag implemented; numeric confidence nullable where not applicable, not calibrated probability. Do not fabricate a score. |
| R07 / T07 | Automatic suggestions, manual/bulk corrections, reusable rules, unknown review | Implemented / verified | Six assignment merchant examples, 36/36 category-or-abstain cases, 13/13 workflow; explicit AMAZON PAY Shopping suggestion requires review | 218 hosted categories were reviewed assignments, not automatic accuracy; no blinded real-world holdout |
| R08 / T08 | Approved income/expense, category/month/payment/account/merchant, count and pending value, filters | Implemented / verified | 15/15 hosted financial checks (29 GETs) repeated Dec 7; exact all five dimensions and six filters | Authenticated main full financial regression; resource tail and concurrency |
| R09 / T09 | Search/filters, edit, bulk recategorize, filtered/full CSV/XLSX | Implemented / verified | Unicode literal search 21/21, audited edits, reviewed bulk assignment; six hosted export checks/four real downloads | Repeat authenticated editing, filtered/empty/cancel/stale browser exports; spreadsheet desktop compatibility not certified |
| R10 / T10 | Repeated upload/retry and cross-document duplicates | Implemented / verified | 10 overlaps linked, both evidence sources retained; genuine equal purchases remain distinct; retry/hash checks | Latest authenticated full import, concurrent D1 undo/replay |
| R11 / T11 | Card repayments and internal transfers; preserve both sides, no double-count | Implemented / verified | INR 25,000 card payment excluded from additional expense, transfer and gateway settlement reviewed; exact golden totals | Latest authenticated mutation and competing-match UI tests |
| R12 / T12 | Refunds, reversals, potential matches, uncertain human review | Implemented / verified | Refund INR 2,000, reversal INR 123; allocation and reconciliation 15/15, uncertain source stays pending | Additional ambiguous/partial match and concurrent undo acceptance |
| R13 / T13 | Working app, Git, schema/migrations, API, README, architecture, tests, logic and assumptions | Partial — current API/schema/architecture updated; final delivery pending | Private GitHub published; main Supabase Worker and separate evaluator live; 51 operations and 62 success statuses verified, 116 mocked auth checks; 15 migrations, 31 tables, 45 FKs, eight rendered diagrams | Current clean-copy dependency tree verified; full clean rebuild blocked by RAM; r3 source packaging and evaluator access; signed-in full financial acceptance |
| R14 / T14 | Mixed suggested 100–300 transaction dataset and expected output (p.7) | Implemented / verified | 7 synthetic documents, 246 raw incl17 metadata, 229 candidates, 10 overlaps, 219 unique candidates, 218 approved, 1 pending; 24/24 sample integrity checks | Synthetic examples only, not proof of universal bank parser accuracy |

No major mandatory feature is known missing. This does not mean every mandatory edge case is independently tested on the new authenticated main version. R13 remains partial until current artifacts and delivery access are aligned.

## Required edge cases (p.7)
| Scenario | Evidence/status |
|---|---|
| Same transaction across documents | Verified 10 overlapping sources linked |
| Same document uploaded more than once | Verified repeat hash/retry without duplicated ledger |
| Bank card bill and card purchases | Verified separate legs; card repayment not additional expense |
| Refund or reversal after purchase | Verified linked adjustments, net expense and allocations |
| Missing/inconsistent merchant | Verified category/abstain cases and merchant alias rules |
| Different date formats/month boundaries | Verified parser and reporting tests; fixture scope |
| Negative/split debit-credit/credit entries | Verified exact normalization, balance checks and four layouts |
| Multiple months/currencies | Verified separate INR/USD reports; 16 currencies precision cases |
| Opening/closing balance and payment due | Verified metadata filtering, 17 nontransaction rows and PDF balance checks |

## Technical expectations (p.5)
Parser registry/browser extraction separated from Hono APIs; chunked resumable processing and durable status, idempotency, checked D1 constraints/atomic commands, immutable source and normalized/audit data, validation and tests implemented. Larger files do not run as unattended server jobs; browser extraction is bounded and resumes via retained evidence. Stack choice is permitted: React/Vite/TypeScript, Hono/Cloudflare Workers, D1/SQLite, PDF.js, SheetJS and Papa Parse. No required PostgreSQL migration, AI/LLM or authentication in original rubric. Supabase Auth is an owner-requested additional feature.

## Optional features (p.7)
| Bonus | Status |
|---|---|
| R15 recurring subscriptions/payments | Pending |
| R15 merchant alias normalization | Implemented / verified |
| R15 explainable unusual spending | Pending |
| R15 monthly financial summaries | Implemented / verified (monthly grouping) |
| R15 custom categories/rules | Implemented / verified |
| R16 multiple currencies with explicit FX | Separate currencies verified; FX conversion pending |
| R17 downloadable monthly spend reports | Partial — date-scoped CSV/XLSX and monthly grouping available; dedicated monthly report not implemented |
AI optional and disabled; no external AI, FX or paid enrichment APIs required. Demo recording optional; written walkthrough exists.

## Current hosted evidence and authentication
- Public synthetic evaluator: https://smartspend-e2e-261206.kumaraaditya324.workers.dev/#analytics ; readiness HTTP200; Dec7 fresh read-only financial15/15, browser exports6/6, original/preview9/9, zero export/preview page errors. Full seven-file hosted workflow previously462 requests/4/4 golden. INR178 approved, income60000.00, net expense57210.76, pending432.10; USD40 approved, income20000.00, net expense7985.60. Never combine currencies.
- Authenticated main: https://smartspend-qa-261206.kumaraaditya324.workers.dev ; HTML200, unauthenticated readiness401 expected. Last recorded Worker4147efa9-2fa5-4720-a246-678831d1a244, separate D1 with15 migrations, three verified identities' workspaces initialized, ten-workspace pilot with aggregate logical storage guards. 97/97 unit tests, 9/9 mocked-provider isolation groups, hosted entry6/6 and form9/9 using simulated provider responses. Google token exchange and verified identities observed previously; full real signed-in dashboard/import-to-export and email recovery not independently accepted. No credentials or private data accessed for this review.
- Current live auth preflight confirms email and Google enabled, signup enabled; anonymous 401 expected. Hosted entry6/6 repeated. Authenticated runner is prepared but real disposable identity credentials must be configured locally; no live authenticated financial test claimed.
- Current auth-version clean Git extraction: npm ci printed 192 packages added but connector timeout prevented exit verification. Independent npm ls --all exit0; 24 direct dependencies; all198 installed entries match, 309/309 resolved/integrity/license metadata; npm audit exit0, zero known advisories. Runtime notices refreshed; 16 installed packages lack standalone root notice. Full clean tests/build blocked by RAM. See [current clean release report](../qa-independent/audit-reports/current-clean-release-2026-12-07.md).

## Submission deliverables (pp.5,9)
| Deliverable | Current status |
|---|---|
| Working frontend and backend | Implemented; separate public evaluator ready for synthetic demonstration |
| Git repository and clear setup | Published private; evaluator access pending |
| Schema and migrations | All15 migrations introspected;31 tables,45 FKs,2 views,15 named indexes,72 triggers; integrity ok, zero FK violations |
| API documentation | Updated Supabase bearer and mode-specific response schemas;51 operations/46 paths,62 observed success statuses,116 additional mocked-auth checks; formal standards validation still pending |
| README/setup | Current clean auth dependency tree verified; installer exit and fresh clean build/tests still unconfirmed |
| Architecture diagram and design decisions | Supabase and separate public evaluator architecture updated; all eight current SVG diagrams rendered and viewport bounds verified |
| Sample input and normalized output | Verified fixtures/expected JSON |
| Duplicate/reconciliation/categorization explanation | Documented, deterministic confidence and limitations disclosed |
| Known limitations / third-party services | Current inventory and runtime notices refreshed; standalone notice exceptions, bundled assets and legal review remain |
| Screen recording or demo walkthrough if possible | Written walkthrough ready; video optional |
| Final archive | r3 source-only candidate generated via scripts/package-current-source.ps1 from reviewed commit; external manifest records exact verification; not full clean-build certification |
| Send submission | Pending owner action; no external delivery or collaborator invite |

## Native cloud build transition (2026-12-07)
Owner chose Cloudflare Workers Builds instead of local builds or GitHub Actions. Guarded CI scripts and existing Worker name prepared; locked placeholder defaults retained; lightweight config tests passed. Current GitHub visibility is public per CLI, superseding older private labels; no visibility change performed. Cloudflare Builds API denied existing authorization (403); owner dashboard screenshot subsequently confirms GitHub connected and builds enabled on main. First successful cloud build and full build-settings verification remain pending. See [35_CLOUDFLARE_BUILDS.md](35_CLOUDFLARE_BUILDS.md). r3 archive is the prior revision; regenerate after CI changes. No runtime deployment or database mutation in this pass.

## Next work in priority order
1. Full authenticated synthetic import/review/reconcile/classify/report/export and two real identity isolation checks. Dedicated runner and live preflight ready; execution blocked pending two disposable confirmed QA identities. See [34_AUTHENTICATED_ACCEPTANCE.md](34_AUTHENTICATED_ACCEPTANCE.md).
2. Complete fresh clean-build/tests when RAM guard passes; installer exit was unconfirmed but current dependency tree, version/license metadata and audit verified. r3 archive is source-only; verify alongside SHA256 manifest. API/schema/diagrams updated.
3. Grant named evaluator access and submit current repository and public synthetic demo.
4. Optional bonus features: recurring detection, explainable anomalies, dedicated monthly report, FX. Branded SMTP/email is outside mandatory rubric; configure only if owner chooses.
5. Separate private-production hardening: post-auth CPU and D1 scale/abuse, session/revocation/retention, remote recovery and accessibility. No claim of unrestricted production acceptance.

## Evaluation weights (pp.5–6)
Parsing 20%; normalization/database 15%; categorization 15%; analytics 15%; reconciliation 15%; API/backend 10%; UI/UX 5%; code/docs 5%. These are the assignment's weights, not a project score.

Evidence index: [submission matrix](../qa-independent/SUBMISSION_EVIDENCE_MATRIX.md), [acceptance checklist](../qa-independent/FINAL_ACCEPTANCE_CHECKLIST.md), [evaluator guide](../qa-independent/EVALUATOR_GUIDE.md), [demo walkthrough](../qa-independent/FINAL_DEMO.md), [assignment alignment](../qa-independent/audit-reports/assignment-alignment-2026-12-07.md), [hosted full workflow](../qa-independent/audit-reports/hosted-full-workflow-2026-12-06.md), [workspace repair](../qa-independent/audit-reports/workspace-capacity-2026-12-07.md), [auth setup](32_SUPABASE_AUTH.md). Existing audit reports are historical evidence. Latest acceptance-preparation pass: live auth entry6/6 and provider preflight; actual isolated financial contract140 requests and116 auth checks with mocked provider; all15 migrations introspected and eight diagrams rendered; fixture integrity24/24. No deployed application or database changes. See docs/34_AUTHENTICATED_ACCEPTANCE.md.
