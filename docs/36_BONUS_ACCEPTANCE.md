# 36 — Bonus feature acceptance

## 2026-12-08 follow-up
Historical FX retrieval and consolidated reports, manual entry, budgets and savings goals implemented; 10 additional units and three isolated browser scenarios passed (100/100 overall before OCR merge). Live non-sensitive Frankfurter USD/INR API smoke returned 200/CORS; mock rate fixture calculations passed. [Extended finance](EXTENDED_FINANCE.md). The December 7 snapshot below describes the previous manual-FX implementation; hosted acceptance still pending.

## Local implementation

- R15 recurring: read-only, approved gross purchase suggestions for the same known merchant/account/currency. The latest consecutive run needs at least three charges, gaps of 6–8 or 25–35 days, and amount differences at most 20% of latest charge. Not confirmation of a subscription. No yearly cadence, scheduling, or automatic changes. Unknown merchants, neutral legs, inconsistent scoped amounts are excluded.
- R15 unusual spend: flag a purchase at least twice the median of largest charges on each of 3–5 prior distinct purchase dates for the same merchant/account. Same-day records do not establish baseline. Gross charges, not net of refunds or reversals; no fraud assertion.
- R17 monthly report: dedicated CSV of exact monthly summary metrics, currency, ledger version, filters and coverage. Latest 120 monthly groups if capped; narrow filters for full detail. Partial-month filters are permitted.
- R16 FX: one selected source currency, user-entered positive decimal rates with explicit source and exact transaction dates, no guessing or latest-rate fallback. Read-only preview and CSV of date-level converted net income/expense plus source and version. BigInt rational math, per-transaction half-even rounding and aggregate limit; missing rate suppresses all converted totals. No automatic provider, persistent rates, or consolidated multi-source totals. Original currency ledger remains authoritative.
- Insights and FX tools load existing scoped analytics pages using the same ledger version, currency, count, cursor and duplicate checks as export. Abort on view/filter change. All calculations in browser; no new API, schema, dependency, AI or billing.

## Executed checks

- TypeScript validation: exit 0.
- Unit suite: 110/110 tests, 10 files (13 new focused tests).
- Node SQLite: 13/13 schema checks; not remote D1.
- Supabase route and isolation suite: 9/9 groups, 55 simulated provider calls; not real login.
- Main live preflight: readiness401/Supabase, email and Google enabled, signup enabled; zero financial writes.
- Added analytics browser regression for monthly CSV, analysis, missing FX rates and successful conversion. Test startup blocked: Playwright reported test URLs on ports 5187 and 52383 already in use. No browser pass claimed. Existing sessions not stopped.
- No production Vite rebuild performed locally. Deployment via existing native Cloudflare GitHub build; verify check and active version separately.

## Remaining acceptance

Real confirmed disposable QA identities and full authenticated import-to-export/isolated access; inspect detailed native cloud logs if permitted; browser UX/accessibility and hosted bonus tests; provider-branded SMTP requires sender/domain/provider settings and real mail verification. No private data or credentials collected. Final source archive and external handoff are separate. Public evaluator remains separate; no deployment or financial write to it.
