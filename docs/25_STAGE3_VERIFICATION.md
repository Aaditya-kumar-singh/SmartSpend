# Stage 3: Normalization and controlled ledger approval

This is a historical stage report. The status and results below describe that stage, not the latest release. See the [current release](43_SUBMISSION_RELEASE.md) for newer evidence.

Status: local vertical slice implemented and tested. Full assignment not complete.

## Implemented
- shared/normalization.ts: exact canonical money conversion with Indian/Western grouping and explicit currency; ISO, DMY, MDY and Excel 1900/1904 date policies; split debit/credit, signed amount, DR/CR column; metadata and invalid dispositions.
- migrations/0004_normalization.sql: versioned mapping/normalized evidence and trigger-backed ledger approvals. Mapping changes before approval only; up to five versions. A raw row has at most one approval. Approval creates ledger row, source link, audit and document status in one SQL command.
- worker/ledger.ts: local-only accounts, mapping, bounded normalization, balance checks, normalized preview, approval and approved ledger endpoints. Running balances ordered by source locator, with explicit newest/oldest and card liability convention.
- src/normalization-screen.tsx: account form, mapping confirmation, normalized review, explicit economic type and reason, ledger list. No category/type inference from sign alone.
- Conservative overlap guard blocks possible same-account/same-signed-amount matches across documents within +/-3 days; not a completed reconciliation engine. Genuine repeats in one document remain distinct.
- Playwright uses separate per-run D1 persistence and port 5174; normal application uses 5173.

## Actual evidence
- 49/49 unit tests, including 16 new normalization tests; 13/13 existing Node SQLite core-schema checks.
- Wrangler 0004 local migration applied, 12 SQL commands successful.
- TypeScript check and production build exit 0. Nonfatal Zod annotation warnings remain.
- Two new Playwright browser/API scenarios passed (38.2s). Full regression suite 4/4 passed in about one minute on isolated local D1: four-format import, normalization/approval, invalid balance/stale mapping/wrong type/concurrent approval/overlap guards, upload integrity.
- Initial full regression attempt could not start on occupied port 5173; changed test port to 5174 without stopping existing application, then passed.
- No remote deployment, paid activation, real financial statement ingestion or modification of existing cloud databases.

## Limitations and decisions
Per-document confirmed mapping with selected sheet/header, not reusable cross-document profiles. Raw source and normalization history retained; incorrect mapping can be revised before approval, but no per-row manual corrections, rejection workflow or bulk approval yet. Unrecognized footer/summary remains invalid; metadata rules limited to header/preamble, other worksheets and blank/repeated headers. Date serial conversion depends on confirmed epoch, and full typed-cell fidelity remains incomplete. Missing balance marked unavailable; inconsistent/incomplete supplied balances block approval. A balance match is not proof of correct extraction. Economic type and reason manually selected; reversals excluded from approval until linking is implemented. Account type and ownership user-confirmed.

No automatic category/merchant/payment method inference, no cross-account transfer/refund/settlement linking or spend analytics. Possible duplicates are conservatively blocked, including genuine cross-document equal purchases until review is added. Source extraction remains client-side and untrusted; full fixture coverage, remote CPU/size/quota limits, public authentication, performance and final responsive UI remain unverified. Custom SKILLS/ACTIVE unavailable.

Existing synthetic Stage 2 source records were not removed from normal local D1; new tests isolated.
