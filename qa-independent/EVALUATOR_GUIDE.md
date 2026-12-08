# SmartSpend — evaluator guide

**Current revision update (8 December 2026):** Application commit `f541b58` passed the native Cloudflare build and live asset checks. Fresh TypeScript, 151/151 unit tests (16 files), 13/13 SQLite, 24/24 fixture checks, 6/6 sandbox mocks, 41-request balance recovery and 15/15 hosted read-only checks passed. Recent focused browser checks: guide 16/16, mapping 8/8, bulk review/highlighting 9/9, discard dialog 5/5. Earlier dated counts and deployment identifiers below are historical, not current combined acceptance. Latest feature details and verification boundaries: [current release](../docs/43_SUBMISSION_RELEASE.md).

**Current candidate (2026-12-08):** see [submission release](../docs/43_SUBMISSION_RELEASE.md) for up-to-date test/deployment evidence. The original seven-file walkthrough and expected INR/USD totals below remain unchanged. Optional [extended finance tools](../docs/EXTENDED_FINANCE.md), [OCR](../docs/OCR_IMPLEMENTATION.md) and [bank sandbox](../docs/BANK_CONNECTIVITY_SANDBOX.md) are separate local scope; no real bank credentials or live banking required to evaluate. Earlier revision and dependency counts below are historical.
Snapshot: 2026-12-07. Public synthetic evaluation and clean local reproduction; not a private production finance service. No real bank access, payment initiation, paid service or external AI is required.

## Quick evaluation — public synthetic evaluator (no login)
See [FINAL_DEMO.md](FINAL_DEMO.md) for the final verified walkthrough and repository access instructions.
- Populated synthetic dataset: https://smartspend-e2e-261206.kumaraaditya324.workers.dev/#analytics
- Main authenticated pilot: https://smartspend-qa-261206.kumaraaditya324.workers.dev/#documents (Supabase login required; Google/email; ten-workspace pilot capacity).
Only the populated evaluator is public and shared. The main app uses a separate authenticated D1 workspace per verified identity. Use only synthetic statements. Do not upload personal documents, reset existing data, or change the populated golden dataset during evaluation. Use a clean local copy for mutation workflows. Latest status and limitations: [33_ASSIGNMENT_STATUS.md](../docs/33_ASSIGNMENT_STATUS.md).
1. In the populated dashboard, verify INR and USD separately against section 5.
2. Open Documents, view an original PDF, inspect extracted rows and source evidence.
3. Open Transactions, review a contributor and its audit history. Inspect Reconciliation and the pending queue.
4. Download CSV and Excel for each currency; compare row counts and scoped totals.
5. To reproduce ingestion, follow the local instructions and fixture mapping below.

## 1. Start a clean local evaluation
Use a separate clean project copy, Node 24 (recorded v24.22.1), npm and installed Chrome for browser tests. Do not use an existing workspace containing financial data.
In PowerShell at the project root:
```powershell
npm ci --ignore-scripts
if (!(Test-Path .dev.vars)) { Copy-Item .dev.vars.example .dev.vars }
npm run db:migrate:local
npm run dev
```
Check every command exit; stop on failure. Open http://127.0.0.1:5173/ and wait for "Local API and database ready". Check /api/v1/health/ready for status ready. Stop the dev server with Ctrl+C when finished. TypeScript and production build passed on the installed dependency tree. Before Supabase Auth was added, two clean extractions produced valid dependency trees and 91/91 tests; the first build exited 0 and the repaired lockfile build produced ten byte-identical artifacts. Latest application revision 9a0284a passed TypeScript, 117/117 units, 91/91 isolated browser checks, 13/13 SQLite schema and 24/24 fixture checks; native cloud build success and live smoke verified. See [submission release](../docs/43_SUBMISSION_RELEASE.md). Current auth-version clean extraction and dependency tree verified: npm ls exit0, 198 installed lock entries match, 309 metadata entries, audit0. npm ci printed completion but connector timed out before exit; local clean tests/build were blocked by RAM. Native Cloudflare Workers Builds subsequently reported success for5703879, and the new main Worker is live with unchanged D1 and Supabase mode. Individual cloud build logs were not independently inspected. No local production rebuild needed. See ../docs/35_CLOUDFLARE_BUILDS.md and audit-reports/current-clean-release-2026-12-07.md. Do not overwrite an existing .dev.vars or delete an existing database to obtain a clean state.

## 2. Verify the sample package
From the root run `node qa-independent/verify-submission-pack.mjs`. The current package passed 24/24 checks with exit 0. This checks fixture integrity, not application import behavior. Files under samples/input are valid synthetic statements; samples/negative contains intentionally invalid inputs; samples/expected holds golden ledger, mapping manifest, metrics and reconciliation references. Do not import negative fixtures into the main golden demo workspace.

## 3. Import and review all seven statements
Import in numbered order to preserve the expected overlap decision sequence. Create six distinct confirmed accounts: bank-a, bank-b, bank-c (INR bank), card-a (INR card), bank-d (USD bank), gateway (INR gateway). Use the same bank-b account for both ICICI-inspired files. The labels are fictional fixture identities, not real accounts. Confirm each mapping, verify blue suggested values and reported balances/order against the original, wait for normalized preview, review the raw values, then approve eligible records using explicit economic types. If balances disagree, use the row-level discrepancies and Revise mapping. Bulk review is page-limited and explicitly confirmed; the first failed approval stops later requests. Consult ledger.json and manifest.json to identify expected transactions by reference/locator, not the generated application UUID.

All configurations use oldest-first order, grouping none, outflow-negative convention; date and description are columns 0 and 1 in the manifest (zero-based). Select the corresponding header names in the UI, not numeric indices if the UI displays column labels.

| Input file | Account | Date format | Mode and zero-based column indices | Expected candidates |
|---|---|---|---|---:|
| 01-hdfc-inspired.pdf | bank-a | ISO | split: debit 2, credit 3, balance 4, ref 5 | 43 |
| 02-icici-inspired.xlsx | bank-b | EXCEL1900 | split: debit 2, credit 3, ref 4 | 44 |
| 03-icici-overlap.xls | bank-b | EXCEL1900 | split: debit 2, credit 3, ref 4 | 10 |
| 04-sbi-card-inspired.pdf | card-a | ISO | direction: amount 2, direction 3, balance 4, ref 5 | 44 |
| 05-axis-inspired.csv | bank-c | ISO | signed: amount 2, ref 3 | 44 |
| 06-unknown-layout.csv | bank-d | ISO | signed: amount 2, ref 3 | 40 |
| 07-gateway.csv | gateway | ISO | signed: amount 2, ref 3 | 4 |

PDF balance examples: HDFC opening 100000.00, closing 94579.90; SBI opening 0.00, closing 7943.96. Use the exact header locator and other configuration fields from samples/expected/manifest.json if UI suggestions differ. Leave the uncertain record pending; never approve it merely to match counts.

## 4. Reconcile and classify
Use samples/expected/reconciliation.json for the expected reviewed relationships. Link the ten overlapping XLS records as duplicates of the existing XLSX records; retain both raw source links. Retain genuine equal purchases TX-0209 and TX-0210 as separate transactions. Confirm owned transfer, card payment, purchase refund, reversal and gateway settlement/batch. Fixture IDs TX-xxxx are lookup labels in expected JSON, not API IDs.

| Decision | Amount |
|---|---:|
| Card payment TX-0202 / TX-0203 | INR 25000.00 |
| Purchase refund TX-0201 / TX-0204 | INR 2000.00 |
| Owned transfer TX-0205 / TX-0206 | INR 1234.50 |
| Reversal TX-0207 / TX-0208 | INR 123.00 |
| Gateway settlement TX-0214 / TX-0215 | INR 8800.00 |

Gateway components TX-0211, TX-0212 and TX-0213 link to payout TX-0214. Confirm each from evidence, then check suggestions or manually select the reviewed category in ledger.json. The prior full API test applied reviewed expected categories manually; it is not a claim of 218 automatically accurate classifications.

## 5. Expected results
After complete reviewed import and reconciliation, with no date/account/category filter, switch currency separately. All values below are decimal display values; JSON golden metric values are integer minor-unit strings.

| Metric | INR | USD |
|---|---:|---:|
| Approved transactions | 178 | 40 |
| Pending | 1 | 0 |
| Gross expense | 59333.76 | 7985.60 |
| Refunds | 2000.00 | 0.00 |
| Reversals | 123.00 | 0.00 |
| Net expense | 57210.76 | 7985.60 |
| Income | 60000.00 | 20000.00 |
| Merchant net income | 9000.00 | 0.00 |
| Merchant fees | 200.00 | 0.00 |
| Cash outflow | 400.00 | 0.00 |
| Pending absolute value | 432.10 | 0.00 |

Total 246 raw rows (17 metadata, 229 candidates), 10 duplicates, 219 unique expected candidates, 218 approved and 228 linked source rows. One pending source stays excluded from approved totals. Do not add INR and USD. Export each currency to CSV and XLSX; check 178 and 40 transaction rows respectively and matching scoped net expense. Verify source retrieval and repeat upload without changing ledger count. Open a transaction and inspect its original source; exercise search, filters, correction and history on a separate test copy if changes would invalidate the golden totals.

## 6. Verification commands
Run heavy phases serially on a machine with sufficient memory. These commands are for the evaluator to execute, not new pass claims.
```powershell
node qa-independent/verify-regression-preflight.mjs
npm run typecheck
npm test
npm run test:db
node scripts/test-review.mjs
node scripts/test-auth.mjs
npm run build
npx --no-install playwright test
```
Playwright uses installed Chrome, a separate persistence directory and port 5175 by default; stop if occupied, select a distinct SMARTSPEND_TEST_PORT rather than killing unrelated processes. For independent fixture/API checks: node qa-independent/verify-full-import.mjs, verify-storage-lifecycle.mjs, verify-review-corrections.mjs, verify-access-resilience.mjs (each path under qa-independent/). Earlier results and known failures are in ISSUE_TRACKER.md; the later full import completed with exit 0 (650 requests, 5/5 acceptance); current hosted workflow completed 462 requests, 4/4 checks, and six actual browser export checks.

## 7. Known limitations and release boundary
The populated evaluator is public and shared by design. The main site now uses Supabase Auth with a separate D1 binding, 15 migrations and a ten-account pilot; 3/3 confirmed workspaces initialized. Full current signed-in financial workflow and real two-identity isolation remain unverified. Optional Cloudflare Access remains a separate implemented source mode, not current main authentication. Neither demo is approved for personal financial data. Server validates source locator bounds but does not independently re-extract uploaded statements. Text PDFs and bounded upright English image-only PDF pages are supported; universal OCR is not. Automatic mapping/classification is conservative and requires review. Unicode search uses simple case folding, not accent stripping or fuzzy matching. Storage quotas and uncommitted discard are implemented; distributed abuse controls and aggregate normalized/audit history bounds remain partial. Cloudflare's measured CPU p99 was 12.789 ms before subsequent optimization; current per-route CPU/memory and maximum workload remain unverified. Cloud backup was restored locally with all original hashes and totals; remote recovery rehearsal remains pending. Clean installation outcome verified independently by dependency tree/tests/build artifacts, with ci exit code unconfirmed. Formal OpenAPI validator and screen-reader audit remain pending. Full nine-page assignment was supplied in chat and reviewed on December 7; see audit-reports/assignment-alignment-2026-12-07.md. Do not claim full rubric compliance or a grade.

## 8. Evidence index
- `openapi.current.json` — updated contract, 51 operations,46 paths;140 financial requests,116 additional mocked-provider auth schema checks,62 observed success statuses; schema subset, not formal OpenAPI conformance.
- `api-current-verification.json` — current API runtime evidence.
- `database-er-draft.md` and `schema-source-inventory.json` — current15-migration inventory,31 tables,45 foreign keys,72 triggers; eight editable [rendered SVG diagrams](diagrams/README.md) verified in Chrome.
- `submission-pack-verification.json` — 24/24 fixture integrity checks.
- `audit-reports/hosted-full-workflow-2026-12-06.md` — 462 hosted requests, 218 reviewed classifications, exact reports; synthetic test DB only.
- `hosted-browser-export-evidence.json` — six hosted browser checks, four actual downloads.
- `audit-reports/responsive-performance-2026-12-06.md` — 90 layout checks, four keyboard checks; performance limitations.
- `audit-reports/unicode-recovery-2026-12-06.md` — Unicode tests and cloud export/local restore.
- `FINAL_ACCEPTANCE_CHECKLIST.md` — current evidence and remaining gates.
