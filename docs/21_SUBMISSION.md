# 21 — Submission checklist
Updated 2026-12-07 against the original nine-page assignment. See [canonical assignment status](33_ASSIGNMENT_STATUS.md) and [evidence matrix](../qa-independent/SUBMISSION_EVIDENCE_MATRIX.md). Checked items are implemented or verified within the documented scope; unchecked items remain open, not necessarily missing mandatory functionality.

## Required deliverables
- [x] Working frontend/backend; separate hosted public synthetic evaluator and Supabase-authenticated main application.
- [x] Git repository published; public access verified without credentials; source and remote commit matched.
- [x] Database source schema and migrations through 0015.
- [x] Current API reference for 51 operations, updated Supabase security and response schemas; 140 isolated financial requests and116 mocked-provider auth checks; structural validation passed.
- [x] README and setup instructions.
- [x] Current Supabase architecture and ER diagram sources; 15 migrations,31 tables,45 FKs; eight SVGs rendered/verified.
- [x] Mixed CSV/XLS/XLSX/PDF fixtures and expected normalized output, verified 24/24.
- [x] Financial logic, duplicate detection, reconciliation, categorization, assumptions and limitations explained.
- [x] Third-party notices and documented free service choices; current 309-entry inventory refreshed. Notice exceptions and bundled-asset/legal review disclosed.
- [x] Written evaluator walkthrough (recording optional).

## Final revision alignment and delivery
- [ ] Additional owner scope (authentication optional in original assignment): independently verify full synthetic import-to-export on current authenticated main and two real identities' isolation. Runner and live preflight ready; requires two disposable confirmed QA users. See [34_AUTHENTICATED_ACCEPTANCE.md](34_AUTHENTICATED_ACCEPTANCE.md).
- [x] Refresh API contract for Supabase mode, 401/503 responses and capacity; validate generated schema/ER/architecture for migrations 0014–0015. Formal OpenAPI standards validation remains a separate check.
- [x] Current clean-copy dependency tree, exact versions, lock metadata, audit and runtime notice inventory verified; no version changes.
- [x] Native Cloudflare GitHub connection and latest application build verified: commit 9a0284a success, live HTML/favicon 200 and anonymous readiness 401. No local rebuild required.
- [ ] Inspect detailed cloud logs for exact installer exit and individual test results; prior local ci exit unconfirmed and current Builds API403.
- [x] Historical r3 source-only packaging workflow and exact Git blob/hash verification; 241 files verified at28e384f. ZIP and manifest generated outside Git.
- [ ] Refresh supplementary ZIP/manifest from final reviewed revision if desired; the assignment requires the Git repository, not a ZIP.
- [ ] Send public GitHub URL, evaluator demo and sample evidence to evaluator. Collaborator invite not required for current public visibility; do not change visibility without owner approval.
- [ ] Optional screen recording.

## Evidence
Seven-file hosted workflow: 462 requests, 246 raw records, 218 approved, 10 overlaps, one pending. Dec 7 hosted public retest: financial15/15, downloads6/6, original/preview9/9. Latest application: 117/117 units, 91/91 isolated browser checks, TypeScript, 13/13 SQLite schema and 24/24 fixture checks. Earlier main evidence: 15 migrations, mocked auth/isolation 9/9 groups, hosted entry 6/6 and form 9/9; three initialized workspaces. See [43_SUBMISSION_RELEASE.md](43_SUBMISSION_RELEASE.md). Successful full signed-in financial workflow remains unverified. Do not equate this scope with real bank coverage or unrestricted production certification.

## Optional improvements (assignment section7; not required)
| Bonus | Current status |
|---|---|
| Recurring subscriptions and recurring payments | Implemented locally; hosted acceptance pending |
| Merchant alias normalization | Implemented |
| Unusual spending with explanations | Implemented locally; hosted acceptance pending |
| Monthly financial summaries | Implemented |
| User-defined categories and categorization rules | Implemented |
| Multiple currencies with explicit exchange-rate handling | Implemented locally — manual historical FX preview; no automated rate retrieval or consolidation |
| Downloadable monthly spend reports | Implemented locally — monthly summary CSV; hosted acceptance pending |

Recurring subscriptions/payments, explainable unusual spending, manual exact-date FX conversion and dedicated monthly report are implemented locally. 110 unit tests, typecheck, 13 schema checks and nine mocked authentication/isolation groups passed. Hosted acceptance remains pending; see [bonus verification](36_BONUS_ACCEPTANCE.md). Merchant aliases, monthly grouping, user categories/rules and separate currencies already implemented. Authentication itself is optional in the rubric; branded SMTP is additional. Resource limits, recovery, accessibility and operational security are separate hardening gates. No paid service authorized.

Evaluation weights: parsing20%, normalization15%, categorization15%, analytics15%, reconciliation15%, API10%, UX5%, quality/docs5%; not an earned score.
