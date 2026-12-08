# 21 — Submission checklist

**Current revision update (8 December 2026):** Application commit `f541b58` passed the native Cloudflare build and live asset checks. Fresh TypeScript, 151/151 unit tests (16 files), 13/13 SQLite, 24/24 fixture checks, 6/6 sandbox mocks, 41-request balance recovery and 15/15 hosted read-only checks passed. Recent focused browser checks: guide 16/16, mapping 8/8, bulk review/highlighting 9/9, discard dialog 5/5. Earlier dated counts and deployment identifiers below are historical, not current combined acceptance. Latest feature details and verification boundaries: [current release](43_SUBMISSION_RELEASE.md).
Updated 2026-12-08 against the original nine-page assignment. See [canonical assignment status](33_ASSIGNMENT_STATUS.md) and [evidence matrix](../qa-independent/SUBMISSION_EVIDENCE_MATRIX.md). Checked items are implemented or verified within the documented scope; unchecked items remain open, not necessarily missing mandatory functionality.

## Required deliverables
- [x] Working frontend/backend; separate hosted public synthetic evaluator and Supabase-authenticated main application.
- [x] Git repository published; public access verified without credentials; source and remote commit matched.
- [x] Database source schema and migrations through 0016.
- [x] Current API reference for 52 operations, Supabase security and response schemas; 143 isolated financial requests and 118 mocked-provider auth checks; structural validation passed.
- [x] README and setup instructions.
- [x] Current Supabase architecture and ER diagram sources; 16 migrations, 31 tables, 45 FKs; eight SVGs rendered/verified.
- [x] Mixed CSV/XLS/XLSX/PDF fixtures and expected normalized output, verified 24/24.
- [x] Financial logic, duplicate detection, reconciliation, categorization, assumptions and limitations explained.
- [x] Third-party notices and documented free service choices; current 319-entry inventory refreshed. Notice exceptions and bundled-asset/legal review disclosed.
- [x] Written evaluator walkthrough (recording optional).

## Final revision alignment and delivery
- [ ] Additional owner scope: actual authenticated two-user financial workflow deferred by owner after second identity failed sign-in; no financial test checkpoint or write. [Runner and scope](34_AUTHENTICATED_ACCEPTANCE.md).
- [x] Refresh API contract for Supabase mode, 401/503 responses and capacity; validate generated schema/ER/architecture through migration 0016. Formal OpenAPI standards validation remains a separate check.
- [x] Current installed dependency inventory, exact versions, lock metadata, audit and runtime notices refreshed, including OCR. Clean install/build verification is separate.
- [x] Native Cloudflare GitHub connection and previously verified builds; latest candidate check tracked separately in [release status](43_SUBMISSION_RELEASE.md).
- [ ] Inspect detailed cloud logs for exact installer exit and individual test results; prior local ci exit unconfirmed and current Builds API403.
- [x] Historical r3 source-only packaging workflow and exact Git blob/hash verification; 241 files verified at28e384f. ZIP and manifest generated outside Git.
- [ ] Confirm latest supplementary ZIP/manifest against final Git commit; Git source, not ZIP, is mandatory.
- [ ] Send public GitHub URL, evaluator demo and sample evidence to evaluator. Collaborator invite not required for current public visibility; do not change visibility without owner approval.
- [x] Candidate-provided [Demo recording (MP4)](https://drive.google.com/file/d/1xnnQVSyjlwc5gFp5eWXEKFqcb0MxSTAK/view?usp=sharing) added.
- [ ] Verify recording playback and evaluator sharing access.

## Evidence
Seven-file hosted workflow (historical): 462 requests, 246 raw records, 218 approved, 10 overlaps, one pending. Dec 7 public retest: financial15/15, downloads6/6, original/preview9/9. TypeScript passed; 151/151 unit tests (16 files), 13/13 base SQLite checks, 24/24 fixture integrity checks and 6/6 bank-sandbox tests. The 100/100 isolated Chrome checks were recorded for the extended-finance source before the OCR merge; dedicated real-browser OCR and isolated Hono tests are documented separately. See [submission release](43_SUBMISSION_RELEASE.md).

## Optional improvements (assignment section7; not required)
| Bonus | Current status |
|---|---|
| Recurring subscriptions and recurring payments | Implemented locally; hosted acceptance pending |
| Merchant alias normalization | Implemented |
| Unusual spending with explanations | Implemented locally; hosted acceptance pending |
| Monthly financial summaries | Implemented |
| User-defined categories and categorization rules | Implemented |
| Multiple currencies with explicit exchange-rate handling | Manual/automatic historical FX and consolidated currency reports tested locally; hosted acceptance separate |
| Downloadable monthly spend reports | Implemented locally — monthly summary CSV; hosted acceptance pending |

See [bonus acceptance](36_BONUS_ACCEPTANCE.md) and [extended finance](EXTENDED_FINANCE.md). Manual entries, browser-local budgets/goals, bounded OCR and local synthetic bank connector are additional owner scope. Real provider, hosted and operational acceptance are separate; no paid activation.

Evaluation weights: parsing20%, normalization15%, categorization15%, analytics15%, reconciliation15%, API10%, UX5%, quality/docs5%; not an earned score.
