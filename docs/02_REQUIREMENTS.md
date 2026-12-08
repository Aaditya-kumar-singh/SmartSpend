# 02: Product requirements
SmartSpend starts with source documents and builds a ledger that can be checked against them. The web application and API run on Cloudflare Free, with Wrangler for local development. Authentication is optional in the original assignment; the main deployment also uses Supabase authentication at the owner’s request. The separate public evaluator contains synthetic data only. **Current status (2026-12-07):** see [33_ASSIGNMENT_STATUS.md](33_ASSIGNMENT_STATUS.md) and [R01–R17 evidence matrix](../qa-independent/SUBMISSION_EVIDENCE_MATRIX.md) for the actual implementation, verification scope and open gates.

| ID | Priority | Acceptance | Test | Current status |
|---|---|---|---|---|
| R01 | P0 | Multi CSV/XLS/XLSX/PDF upload, per-file durable status | T01 | Implemented / verified (synthetic) |
| R02 | P0 | Type detection/override and account confirmation | T02 | Implemented / verified (synthetic) |
| R03 | P0 | Configurable layouts/delimiters/sheets/date/sign/currency; fourth layout adapter only | T03 | Implemented / verified (synthetic) |
| R04 | P0 | Preview raw/normalized and row issues before commit | T04 | Implemented / verified (synthetic) |
| R05 | P0 | Preserve file, raw narration/amount, row/page locator | T05 | Implemented / verified; extraction boundary |
| R06 | P0 | Common model assignment pp.2–3 | T06 | Implemented / verified; qualitative confidence |
| R07 | P0 | Category suggestions, corrections, bulk and reusable rules | T07 | Implemented / verified (synthetic) |
| R08 | P0 | Approved income/net expense/month/category/account/payment/merchant, pending count/value | T08 | Implemented / verified (hosted evaluator) |
| R09 | P0 | Search, filters, edit, CSV/XLSX export | T09 | Implemented / verified; authenticated retest pending |
| R10 | P0 | Idempotent retry and duplicate sources preserved | T10 | Implemented / verified; concurrency pending |
| R11 | P0 | Card payments/owned transfers excluded from spend, both legs preserved | T11 | Implemented / verified (synthetic) |
| R12 | P0 | Refund/reversal linking and uncertainty review | T12 | Implemented / verified; edge/race retest pending |
| R13 | P0 | Working app, migration, docs, API, tests, diagram | T13 | Partial — artifacts implemented, public repo/cloud build verified; actual submission pending |
| R14 | P0 | Mixed 100–300 transaction sample with expected output | T14 | Implemented / verified (synthetic) |
| R15 | P1 | Recurring, aliases, anomaly, summary | T15 | Implemented locally — recurring/anomaly added; hosted acceptance pending |
| R16 | P1 | Separate currencies; optional historic FX | T16 | Implemented locally: manual and automatic historical rates, consolidated reference-currency reports; hosted acceptance pending |
| R17 | P1 | Monthly report | T17 | Implemented locally — dedicated monthly CSV; hosted acceptance pending |

Upload -> identify/account/map -> extract -> validate -> preview -> explicit approval -> reconcile/classify -> analyze/export. Partial approval disclosed, pending excluded. Proposed limits 5 MiB/file, 128 KiB chunks, 10 files/batch, 300 pages, 10k candidates/file, 10k canonical rows/workspace, 100 MiB source quota; test before claiming. Browser extraction resumes on reopening; server validates but does not independently re-extract files. Quota errors explicit. Desktop first, mobile functional, AA target. No guessed amounts/date/currency. Exact arithmetic, immutable raw, auditable edits. No live bank login/payment initiation or universal bank coverage. OCR best-effort.
Weights: parsing 20%, normalization 15%, categories 15%, analytics 15%, reconciliation 15%, API 10%, UX 5%, quality/docs 5%. Financial correctness precedes optional enhancements.


2026-12-08 additional owner scope (not rubric changes): [extended finance, OCR and bank sandbox](EXTENDED_FINANCE.md).
