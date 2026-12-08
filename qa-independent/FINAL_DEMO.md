# SmartSpend — final evaluator walkthrough

**Current revision update (8 December 2026):** Application commit `f541b58` passed the native Cloudflare build and live asset checks. Fresh TypeScript, 151/151 unit tests (16 files), 13/13 SQLite, 24/24 fixture checks, 6/6 sandbox mocks, 41-request balance recovery and 15/15 hosted read-only checks passed. Recent focused browser checks: guide 16/16, mapping 8/8, bulk review/highlighting 9/9, discard dialog 5/5. Earlier dated counts and deployment identifiers below are historical, not current combined acceptance. Latest feature details and verification boundaries: [current release](../docs/43_SUBMISSION_RELEASE.md).
Updated 2026-12-08. Public synthetic evaluator requires no login; separate authenticated main requires Supabase sign-in. No paid service required. See [current assignment status](../docs/33_ASSIGNMENT_STATUS.md).

## Links
- Populated evaluator: https://smartspend-e2e-261206.kumaraaditya324.workers.dev/#analytics
- Main authenticated import pilot: https://smartspend-qa-261206.kumaraaditya324.workers.dev/#documents (verified Google/email identity required; ten-workspace capacity).
- Public source repository: https://github.com/Aaditya-kumar-singh/SmartSpend (anonymous visibility verified; no invite required).
- [Demo recording (MP4)](https://drive.google.com/file/d/1xnnQVSyjlwc5gFp5eWXEKFqcb0MxSTAK/view?usp=sharing) — candidate-provided recording; playback and evaluator access not independently verified.
- API: openapi.current.json; rendered diagrams: diagrams/README.md; setup, samples and financial logic: EVALUATOR_GUIDE.md.

## Suggested read-only demonstration
1. Open populated Analytics, select INR. Show 178 approved transactions, income 60,000.00, gross expense 59,333.76, refund 2,000.00, reversal 123.00, net expense 57,210.76, surplus 2,789.24, one pending 432.10.
2. Change category, date, account, payment, type and search filters; inspect contributors. Reset filters. Switch USD: 40 transactions, income 20,000.00, net expense 7,985.60, surplus 12,014.40. Never sum unconverted currencies.
3. In Documents, view the HDFC-inspired PDF and raw source rows; download original. All seven original downloads were hash-verified. Explain browser extraction, mapping, original retention and approval.
4. Inspect reconciliation, overlaps, transfers, card payments, refund/reversal and gateway settlement. Internal transfers and card payments are not expenses; duplicate evidence is not counted twice.
5. Open Rules/classification and Review. Explain deterministic suggestions, ambiguous intermediaries, reusable corrections and immutable audit. Do not change the golden dataset.
6. Export CSV and Excel separately for INR/USD. Verify 178 and 40 rows and exact scoped totals.
7. Show repository documentation, diagrams, sample manifest and expected output. For mutation demonstrations use fictional inputs only in the import demo or an isolated evaluation copy. Never upload personal statements.

## Additional current-main demonstration
In an isolated local workspace or an authorized synthetic account, show the page guide, request-driven loading, blue suggested mapping fields and amber manual decisions. Apply detected balances/order only after comparing the source. Demonstrate mismatch recovery without re-uploading, then select and confirm eligible bulk-review rows. Show the discard popup and cancel. The public golden evaluator may have older UI; do not change its records.

## Historical live evidence
Latest check: both sites HTML200; public evaluator readiness200/demo; authenticated main anonymous readiness401 expected. Main has three initialized workspaces; full real signed-in financial workflow still needs independent verification. 15/15 hosted financial checks (29 GET requests), 6/6 dashboard/export checks including four actual downloads, 9/9 original document/preview checks including seven SHA256-identical downloads and nonblank mobile PDF rendering. Earlier full hosted import: 462 requests, 218 approvals, 246 raw rows, 10 overlaps, one pending. No financial writes during final read-only demonstration.

## Submission boundary
Owner must share public GitHub and demo links with evaluator. No external submission sent. Candidate-provided recording linked above; playback and evaluator access remain to be verified. Earlier application native cloud build succeeded for 9a0284a; the latest f541b58 build and live assets passed separately; live main HTML and favicon return 200, readiness 401 and obsolete PDF module 404. Earlier active Worker a83a50b8 is historical. Individual logs not independently inspected. r3 source-only ZIP is prior revision; use current Git source or regenerate supplementary ZIP with manifest. See current-clean-release-2026-12-07.md for remaining clean-build limitations. API contract and rendered diagrams now include current Supabase mode and15 migrations. Lockfile metadata repaired without version changes; clean trees/tests/build verified, installer exit unconfirmed due connector timeout. License inventory complete; standalone notice exceptions and bundled-asset/legal review remain. Public shared demo is not appropriate for real records; private security, post-optimization resource limits, remote recovery and full accessibility conformance remain production-hardening gates.

## Optional demonstration in an isolated copy
Show archived/restored accounts and pagination, manually stage a fictional transaction, set a monthly budget and savings goal, run consolidated FX with disclosed exact-date rates, and import a synthetic English scanned PDF. Keep the golden dataset read-only. The bank sandbox is a local operator tool, not live banking; [extended features](../docs/EXTENDED_FINANCE.md). See [current release](../docs/43_SUBMISSION_RELEASE.md); earlier deployment identifiers above are historical.
