# Stage 6B: Review, corrections and readiness

This is a historical stage report. The status and results below describe that stage, not the latest release. See the [current release](43_SUBMISSION_RELEASE.md) for newer evidence.

Status: implemented; isolated correction API verified. Current browser/build gates remain open.

## Changes
- Migration 0010_review_corrections.sql: atomic correction command and source correction tables/triggers, audit before/after, source-preserving corrections, revision and overlap guards, document review-status updates.
- GET /health/ready checks required current schema tables/views/triggers and initialized local workspace. No remote access enabled.
- worker/review.ts: paginated unresolved normalized source queue, transaction detail/audit, reviewed source correction and transaction correction APIs. API validates exact decimal and date/type/sign. Identical command retry returns existing result; stale/conflicting request blocked.
- src/review-screen.tsx: dedicated review queue, raw evidence, approval/linked review and correction form; tracker editor/audit. Export includes original and effective descriptions. Classification preview uses effective narration. PDF extraction now requests cancellation after 60 seconds.
- Sample pack copied from independent QA: seven originals, six expected JSON files, four negative fixtures, 17 byte-identical copies in samples/.

## Executed verification
- node scripts/test-review.mjs exited 0, 16 counted checks across all ten migration prefixes, actual Hono handlers with isolated Node SQLite D1-shaped adapter. Checks include readiness before/after full migration, invalid-row resolution with unchanged raw/normalized evidence, command replay, stale revision, audit, exact updated totals, sign rejection, verified-balance and overlap guards.
- Seven-file full import rerun printed 5/5 final checks, 650 API requests, 218 approved/classified, 10 duplicate source links and exact INR/USD totals with migration 0010. Runner timed out after successful output; clean process exit not confirmed.
- Wrangler local migration 0010 reported 10 commands successful and migration applied; runner timed out after output. No remote command.
- TypeScript commands timed out at 35 and 60 seconds without confirmed exit. Final production build and browser regression not confirmed.

## Decisions and limitations
Corrections preserve original extraction and normalization snapshots. Source correction is explicit correction plus approval, limited to balance-unavailable statements; verified/incomplete/mismatched balance scenarios need a separate safe revalidation workflow. Approved transaction edits require one source and no active overlap, reversal, pair or gateway membership. Date/amount edits require unavailable balances and no new cross-document overlap. Account/currency/reference changes, category edit inside tracker, bulk approve/reject, balance-revalidation, correction undo UI and comprehensive source re-extraction remain pending. Effective narration is separate from original. PDF timeout safeguard is not yet browser stress-tested; no new archive resource controls. QA should verify review and correction workflows, audit/exports, concurrency, invalid inputs, dark/mobile layout, PDF timeout and earlier browser release gates.

Remote auth/isolation, quotas and deployment remain open. Custom SKILLS/ACTIVE was not present.

## Independent QA handoff
Independent chat owns qa-independent/ only; main development owns source and migrations. Read this document and qa-independent/ISSUE_TRACKER.md. Use isolated test DB and dynamically derived actual Vite URL. Run latest typecheck/build/unit/core DB and browser suites if command runner permits. Check current schema readiness at every migration prefix (including all ten), source/transaction corrections and concurrency/stale replay, verified-balance/linked guard, unchanged raw/source evidence, category invalidation after type edits, effective description search and export, review queue disappearance and document statuses. Validate all 7 sample input files against manifest, actual browser downloads, cancellation/version drift, nine routes, keyboard/320–1440px/light/dark. Test PDF abort/timeouts safely. Record evidence, failures and updated status in qa-independent/ only; no source edits, remote deployment, live financial data or paid services.
