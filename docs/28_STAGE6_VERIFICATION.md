# Stage 6: Reporting, exports and workspace UI

This is a historical stage report. The status and results below describe that stage, not the latest release. See the [current release](43_SUBMISSION_RELEASE.md) for newer evidence.

Status: implementation saved; backend and export serialization verified, final browser/build gates open. Do not mark Stage 6 completely verified.

## Implementation
- 0009_analytics.sql: shared canonical metric and allocation views, refund split/remainder, reversal original category/merchant inheritance, indexes and document version triggers. Gateway fees are included in gross expense exactly once per 03_FINANCIAL_RULES; merchant fees are a diagnostic subset. Prior gateway scenario expected gross/net adjusted accordingly.
- worker/analytics.ts: currency-scoped summary, dimensions, exact contribution pages, date/account/category/type/payment/search filters, pending and unprocessed document counts, atomic ledger version checks; cash withdrawals separately disclosed. Review scope explicitly currency-wide (all dates/accounts). 
- shared/export.ts and src/export.worker.ts: CSV and XLSX, preserved exact decimal strings, separate whole signed amount and scoped impact, masked account suffix, up to 20 locators and total source count, scope/version metadata on rows and XLSX scope sheet. CSV formula detection normalizes for checking only and strips leading Unicode whitespace/control/format characters in the probe, retaining original content with protective apostrophe. Empty CSV has header only.
- src/report-screen.tsx/main.tsx and styles: nine hash routes, responsive workspace shell, summary, breakdowns, exact-value tables, evidence, exports and navigation to review/category workflows. Long heading wrapping, target height, dark header contrast and named scroll regions improved; not visually certified.
- Follow-up from independent QA: Uber Eats food, explicit Uber trip/ride travel, ambiguous Uber abstains; fully allocated single-category refund and linked reversal preview inherit original metadata, partial/split refund preview requires review and reporting allocations remain authoritative.

## Executed verification
- Wrangler local 0009 migration, 9 commands successful in preceding Stage 6 turn.
- TypeScript passed and 87/87 unit tests passed after cash/export/category fixes; 13/13 original Node SQLite schema checks passed. Later accessible-name/CSS-only changes not yet covered by a clean production build.
- Re-executed node qa-independent/verify-stage6.mjs: 16/16 passed on isolated SQLite with D1-shaped adapter, direct seed of 219 synthetic ledger records, actual Hono and export worker code. INR 178 approved, USD 40 approved, 1 pending. INR gross 59333.76, refunds 2000, reversals 123, net expense 57210.76, income 60000, surplus 2789.24, merchant net income 9000, merchant fee subset 200, cash outflow 400. USD net expenses 7985.60 and income 20000. Pending 432.10 INR. All tested contributor sums, filter results, stale snapshot, CSV/XLSX roundtrip and 15 Unicode/formula risk prefixes passed. Not actual browser downloads or remote D1.
- Re-executed verify-categorization.mjs: 36/36 synthetic category/abstain cases, 12/12 asserted merchant names, 13/13 workflow checks including actual refund inheritance preview; not blinded holdout or production accuracy.
- Re-executed verify-reporting-allocations.mjs: 5/5 passed including split, remainder, undo, gateway fee inclusion and canonical net agreement.
- Playwright analytics.spec.ts: server initially blocked by occupied ports. Configurable isolated test port added, default 5175; retry at 53123 reached actual local D1 API assertions through line 46, then timed out at Chrome page.goto (120s overall). Recovered error-context.md confirms failure at navigation rather than report assertions. Navigation waits changed to domcontentloaded with 30s limit; rerun not yet confirmed. Production build command timed out without confirmed exit. No full regression run confirmed after new navigation. A timed-out CSS append repeated; duplicates removed.
- Independent QA handoff and scripts left unchanged. No new dependencies, paid activation, remote deployment or real statement data.

## Outstanding gates
Browser download/export cancel/version drift, visual desktop/mobile/dark/keyboard and full navigation regression, production build clean exit. Review screen currently reuses documents; dedicated central queue, inline corrections, full filter preservation, mobile list and full source audit UI remain partial. Refund/reversal allocations are authoritative in reports; manual metadata only affects unallocated refund remainder. Candidate warnings/linked reversal category correction UX still needs review.

Full mixed-format 219-record import/approval/reconciliation/export and sample placement pending; independent seed is not complete ingestion acceptance. Empty CSV lacks scope metadata, spreadsheet compatibility untested. Remote auth/readiness/quotas, free CPU and security gates pending. Custom SKILLS/ACTIVE missing. LocalMCP, Wrangler, Vitest, Playwright and independent Node SQLite scripts used.
