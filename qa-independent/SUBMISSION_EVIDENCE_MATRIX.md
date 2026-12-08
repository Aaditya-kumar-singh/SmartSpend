# SmartSpend — assignment submission evidence matrix

**Current revision update (8 December 2026):** Application commit `f541b58` passed the native Cloudflare build and live asset checks. Fresh TypeScript, 151/151 unit tests (16 files), 13/13 SQLite, 24/24 fixture checks, 6/6 sandbox mocks, 41-request balance recovery and 15/15 hosted read-only checks passed. Recent focused browser checks: guide 16/16, mapping 8/8, bulk review/highlighting 9/9, discard dialog 5/5. Earlier dated counts and deployment identifiers below are historical, not current combined acceptance. Latest feature details and verification boundaries: [current release](../docs/43_SUBMISSION_RELEASE.md).
Snapshot 2026-12-08. Existing assignment rubric unchanged. Current installed-tree unit 151/151, base schema 13/13, fixture 24/24, bank sandbox 6/6; prior extended-finance UI 100/100. See [current release](../docs/43_SUBMISSION_RELEASE.md).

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
| R13 / T13 | Working app, Git, schema/migrations, API, README, architecture, tests, logic and assumptions | Partial — final external delivery pending | 52 operations, 63 success statuses, 16 migrations, 31 tables, 45 FKs; source, setup, diagrams and fixture evidence updated | Latest cloud verification separate; real two-user test deferred; handoff pending |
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

## Optional features (p.7)
| Bonus | Status |
|---|---|
| R15 recurring subscriptions/payments | Implemented locally; browser/hosted acceptance pending |
| R15 merchant alias normalization | Implemented / verified |
| R15 explainable unusual spending | Implemented locally; browser/hosted acceptance pending |
| R15 monthly financial summaries | Implemented / verified (monthly grouping) |
| R15 custom categories/rules | Implemented / verified |
| R16 multiple currencies with explicit FX | Manual and automatic historical rates plus consolidated reference-currency reports locally tested; hosted acceptance pending |
| R17 downloadable monthly spend reports | Dedicated monthly summary CSV implemented locally; browser/hosted acceptance pending |
AI optional and disabled; no external AI, FX or paid enrichment APIs required. Demo recording optional; written walkthrough exists.


See canonical status for current deployment, deliverables, limitations and priorities.


Additional owner scope: [extended finance, OCR and bank sandbox](../docs/EXTENDED_FINANCE.md).
