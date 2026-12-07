# SmartSpend — assignment submission evidence matrix
Snapshot 2026-12-06. Based on docs/02_REQUIREMENTS.md R01–R17/T01–T17, docs/21_SUBMISSION.md, actual QA evidence and implementation notes. The original assignment PDF/pages 2–3 are not available in inspected project tree; this is a requirements-doc trace, not a certified comparison to the original assignment or an estimated grade. Verified locally means scoped evidence, not production acceptance. 14 P0 requirements: 4 verified locally, 10 partial. 3 P1: 1 verified core, 2 partial/deferred extras. No claim that a weighted rubric score is earned.

| Requirement | Priority | Status | Acceptance | Evidence | Remaining / release gate |
|---|---|---|---|---|---|
| R01 | P0 | Partial | All four formats, durable status | 650-request seven-file API workflow; 7/7 files; two PDF balance checks; interrupted upload resume passes | Final multi-file browser regression, max-size resource measurement, discard and paginated document list (Q03/Q25) |
| R02 | P0 | Partial | Type detection/override and account confirmation | Stage 2/3 docs and actual six synthetic accounts, confirmed type approval | Latest browser detection/override and ambiguous type UX; explicit ownership checks in runtime |
| R03 | P0 | Partial | Configurable layouts; fourth layout | Actual A–D mapping, legacy XLS, XLSX date serials, semicolon CSV and unknown layout; 229 candidate values matched | Reusable versioned profiles, selected sheets/encoding/date edge cases and browser validation |
| R04 | P0 | Partial | Raw/normalized preview before commit | Actual preview, normalization and approval; 17 metadata rows; invalid date/amount/sign tests | Latest browser preview and error/correction states; audit pagination Q24 |
| R05 | P0 | Partial | Original file, raw fields, locators | Original SHA-256 and chunks retrieved; 228 approved source links; corrections leave evidence unchanged | CSV bounds gap Q04, source extraction trust disclosure, browser evidence navigation |
| R06 | P0 | Partial | Common model | 11 migrations; exact integer amounts; 16 currencies; source/ledger links; correction and audit | Original assignment pages 2–3 not provided in project docs; compare authoritative field list directly before claiming full compliance |
| R07 | P0 | Verified locally | Suggestions, corrections, bulk, reusable rules | 36/36 synthetic category-or-abstain; 13/13 workflow; 218 reviewed manual assignments; Stage 5 browser pass documented | Not a blinded holdout or real-world accuracy; latest UI regression and remaining bulk/all-filter options |
| R08 | P0 | Partial | Approved metrics and review counts | Golden INR/USD matched; 16/16 currency precision; filter/contributor and allocation checks; one pending INR 432.10 | All dimensions and pending edge cases in latest browser; review/coverage disclosures and resource measurements |
| R09 | P0 | Partial | Search/filter/edit/CSV/XLSX | Actual API filter, stale snapshot, corrections, export serialization; 218 export rows exact; Unicode prefix cases | Browser download/cancel/version drift; empty CSV scope, masked reference and inclusion fields; Unicode search Q26 |
| R10 | P0 | Verified locally | Idempotent retry and duplicate sources | 10 overlapping records linked with both sources retained; repeat upload/chunk/stage; genuine equal purchases retained | Remote D1 races and browser undo retest |
| R11 | P0 | Verified locally | Transfers and card payments neutral | Full API workflow, both legs retained, neutral legs and expected totals; gateway settlement confirmed | Remote races and unmatched/competing pair UX Q09/Q10 |
| R12 | P0 | Partial | Refund/reversal link and uncertainty review | Actual reversal, refund, allocation split/remainder, undo and inheritance tests; unknown P2P pending | Unmatched/partial refund warning, ambiguous candidates, final review UX |
| R13 | P0 | Partial | App/migrations/docs/API/tests/diagram | Actual Hono routes; 11 migrations; Mermaid architecture and ER in 04/05; API prose 09; verification docs | Machine-readable OpenAPI not found; current build/browser, clean Git/install, license and live protected deployment Q01/Q06/Q07/Q16 |
| R14 | P0 | Verified locally | Mixed 100–300 transaction sample | 219 unique, 229 candidates, 246 raw incl. 17 metadata, 7 files across 4 formats; all 17 submission artifacts identical; 650-request golden workflow | Browser/remote acceptance tracked separately; no real customer data |
| R15 | P1 | Partial / deferred extras | Recurring, aliases, anomaly, summary | Alias rules and analytics summary implemented and tested | Recurring/anomaly engine not observed in worker; defer bonuses until mandatory gates |
| R16 | P1 | Verified locally | Separate currencies; optional historic FX | 16 supported currency exponents, exact report and CSV sums, currency isolation | Optional historic FX not implemented/tested; no currency conversion claim |
| R17 | P1 | Partial / deferred extras | Monthly report | Monthly analytics grouping and chart data implemented; month/inclusive date tested | Dedicated monthly report artifact/export not verified; latest browser pending |

## Latest rerun evidence
- verify-full-import.mjs: all eleven migrations; 650 requests; 7/7 document logs; 218 approved/categorized, 228 linked sources, 1 pending, 5/5 final assertions printed. INR gross 59333.76, net expense 57210.76, income 60000, merchant net income 9000, cash 400, pending abs 432.10; USD net expense 7985.60, income 20000. Entire JSON result printed, then runner timeout at 25s; clean exit not confirmed on this rerun. Earlier clean exit is documented; PDF.js standardFontDataUrl warnings remain. Do not report latest command exit 0.
- verify-storage-lifecycle.mjs: 8/12; 150 requests; out-of-file locator, aggregate staged budget, abandoned discard API, 100-document list cap still fail.
- verify-review-corrections.mjs: 10/11; 150 requests; all 11 migration prefixes and 17 submission files pass; audit list still 55 stored/50 returned without pagination.
- verify-regression-preflight.mjs: 1256 MiB free, 16276 MiB disk, conservative 2048 MiB RAM guard blocks heavy regression. No build/browser launched.
- Historical independent tests: category 36/36 + 13/13; analytics 16/16; auth suite 21/21 and resilience 12/13; precision 40/41 (all 16 currencies exact, Unicode search gap); previous results not re-executed in this turn. See ISSUE_TRACKER.md and audit-reports.

## Submission checklist crosswalk (docs/21)
| Deliverable | State |
|---|---|
| Clean Git, notices, secrets | Partial: Git previously zero tracked files, targeted 79-file scan clean, draft notices available; clean install, full scan, license/bundle review and 183 missing integrity/resolved entries pending |
| Working app, migrations, ER/architecture, OpenAPI | Partial: API workflow and 11 migrations verified; Mermaid diagrams exist; OpenAPI artifact not found; latest production build/browser unverified |
| Mixed inputs and expected outputs | Verified locally; 17 submission files byte-identical |
| Fourth layout / preview / errors | Verified at API scope; browser/profile/evidence gaps remain |
| Reupload / overlaps / repeats / transfers / refunds / reversals / undo | Verified at tested local scope; remote concurrency and warning UX pending |
| Category rules / bulk / analytics / drilldown / exports | API/serialization verified; final browser and metadata pending |
| Actual test metrics and limitations | Evidence reports available; latest rerun exit caveat; no real-world classifier accuracy, no full-limit CPU claim |
| Security / privacy / AI / dependencies | Partial: Access auth isolation in process; no external AI enabled, no paid service; Q03/Q04/Q06 and live security remain |
| Responsive screenshots / keyboard | Latest final browser blocked; historical browser findings and CSS changes need retest |
| Dedicated Free deployment / auth / CPU / quota | Pending; keep locked until approvals and live acceptance |
| Optional 3–5 minute demo | Not verified; record only after browser workflow stable |

## Handoff priorities
1. Main implementation: Q03/Q04/Q24/Q25 resource/provenance/pagination, JWKS cooldown; then verify with storage and review scripts. Preserve existing application flow.
2. QA: release RAM safely and run typecheck, unit, isolated build and browser phases serially with explicit exit codes; review Q19–Q22 and Q16. No blind process termination.
3. Submission: machine-readable current API spec (not planned endpoints), reconcile docs with actual implementation, reviewed notices and clean repository/install; validate actual assignment field list. Optional recurring/anomaly/FX/report only after mandatory gates.
4. Remote: explicit approval, dedicated Free environment, verified Access and D1 isolation, quota/CPU/retention/backup acceptance. No unrelated DB, paid activation or public exposure.

## Evidence provenance
All financial tests are synthetic and in isolated in-process SQLite/D1-shaped adapters unless stated otherwise. No deployed Cloudflare runtime, current full browser workflow, fresh install, actual spreadsheet compatibility or production compliance claim. Local custom skills registry unavailable; used LocalMCP, actual Node/project scripts and documentation. No main application files, dependencies, Git, existing DBs or processes changed.
