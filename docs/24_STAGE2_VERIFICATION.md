# Stage 2: raw ingestion verification

This is a historical stage report. The status and results below describe that stage, not the latest release. See the [current release](43_SUBMISSION_RELEASE.md) for newer evidence.

Status: local raw-ingestion vertical slice implemented; normalized ledger and remote deployment not complete.

## Implementation
Papa Parse 5.7.1, SheetJS CE 0.20.3 official tarball, PDF.js 6.5.438, browser workers and Playwright 1.65.2. Dependency lock updated with lifecycle scripts disabled. D1 migrations 0002 (local workspace/source hash uniqueness/verified chunk deletion guard) and 0003 (raw staging state/count guards) applied locally. Hono document API verifies full original SHA-256, bounds chunks, checks retry conflicts, persists raw rows with locators, returns paged preview.

Browser import UI supports multiple files, progress, pause, original retrieval and resume. Header aliases identify A/B/C/D without downstream changes.

## Executed evidence
- TypeScript typecheck: passed after removing obsolete PDF.js configuration option.
- Vitest: 33/33 tests across 4 suites; includes 11 parsing/mapping tests and earlier 500 generated monetary round trips.
- Node SQLite initial-schema regression: 13/13 checks.
- Wrangler local migrations: 0002 and 0003, 7 commands successful.
- Vite production build: frontend and Worker compiled; nonfatal Zod annotation warnings. Tool timed out after build success messages, so clean command exit not independently captured for latest build.
- Playwright real installed Chrome: one four-format browser scenario passed (25.0s), generated CSV, XLS, XLSX and PDF, stored and previewed source records, repeated upload and reload verified. First run timed out after page navigation; prebundling dependency adjustment and retry passed.
- Separate Playwright API/D1 scenario passed (13.4s): missing finalize chunks, staging before verification, resume/replay, changed chunk conflict, original byte equality, repeated row, conflicting row, wrong completion count, duplicate file retry, missing mutation header rejection.
- npm audit --omit=dev reported zero advisories; not an exhaustive dependency/security audit.

## Limitations and remaining gates
No real bank statement samples or universal bank compatibility claims. Raw evidence only: no confirmed account/type mapping, normalized preview, balance check, categorization, reconciliation or approved ledger writes. CSV UTF-8 and decoded offsets; explicit encoding selection/physical lines pending. Excel all worksheets; full typed cell/format fidelity and date conversion pending. PDF simple geometry; multiline/repeated headers and bank-specific tables need additional fixtures; no OCR or password UI. Browser extraction untrusted; server does not independently re-extract. First-generation staging only; no remapping or incomplete upload deletion service yet. Five MiB upper limit and 10k rows are design caps, not stress-tested remote limits; whole-file hashing/D1 BLOB transport and staging query costs need actual Free CPU/quota benchmarking. Test records are synthetic and remain in local D1; use a separate test persistence path before larger suites. No remote writes, paid services or real statements. Custom SKILLS/ACTIVE unavailable. Official references: https://docs.sheetjs.com/docs/getting-started/installation/nodejs/ ; https://mozilla.github.io/pdf.js/getting_started/ ; https://developers.cloudflare.com/d1/worker-api/.
