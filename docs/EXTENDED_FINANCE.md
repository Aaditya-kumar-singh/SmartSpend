# Extended finance features (2026-12-08)

The tools described here work with the reviewed ledger. They leave the original assignment requirements, expected sample results and core reporting rules unchanged.

| Feature | Implementation and evidence | Limits |
|---|---|---|
| Historical FX | Frankfurter v2 reference rates, explicit fetch action; exact-date pair validation, decimal arithmetic and missing-rate refusal. Live non-sensitive USD/INR service smoke returned HTTP 200 and CORS; deterministic unit/browser fixtures verify the calculation. | Only pair/date ranges sent, no financial amounts, account IDs, descriptions or auth tokens. Rate coverage/availability not guaranteed; manual rates remain available. No permanent rate cache or actual bank FX claim. |
| Consolidated reports | Collects complete version-checked currency pages, per-row half-even conversion, identity rate for target currency, duplicate rejection, totals and downloadable rate detail CSV. | All applicable currency accounts in current report scope; unavailable with a single-account filter. Never sums unconverted values; missing rates suppress totals. No bank balance or automatic posting. |
| Manual entry | Creates explicitly labeled user-entered CSV with stable draft reference, currency, date, description and signed amount; stages via existing source upload/hash/mapping pipeline. Browser test verifies source digest and raw extraction. | User confirms matching-currency account and economic type before approval; not bank-issued evidence. No bypass of review. |
| Monthly budgets | Per-currency, per-month spending limit and approved net expense comparison. | Browser-local workspace-specific storage; no cloud sync, ledger mutation or cross-device backup. |
| Savings goals | Name, target, saved amount, optional due date, edit/remove and progress. | Self-reported, not actual balances; browser-local, not synced or backed up. |
| Scanned PDF OCR | [OCR implementation](OCR_IMPLEMENTATION.md): bounded local English image-only pages, original and confidence flags retained. | No universal/multilingual/handwritten or degraded scan accuracy guarantee. |
| Bank data | [Bank sandbox](BANK_CONNECTIVITY_SANDBOX.md): local Setu operator script, synthetic INR consent/session/CSV workflow, 6/6 mocked tests. | Not a hosted connection, real provider test or live bank feed; credentials and regulated onboarding outstanding. |

Extended finance tests: 10 focused unit tests, plus three isolated browser scenarios (historical FX/consolidation, planning/persistence, manual CSV staging) in the 100/100 run. Combined source unit suite 138/138, base SQLite 13/13, fixture 24/24. No new finance-planning schema migration; the OCR feature has its own pinned, licensed same-origin dependencies. No paid service activation or live financial mutation. Authenticated end-to-end acceptance is deferred at owner request; hosted feature verification is separate.

Reproduce with npm run typecheck, npm test -- --maxWorkers=1, node qa-independent/verify-ui-refresh.mjs, node --test scripts/test-setu-bank-sandbox.mjs; OCR commands in its documentation. See [submission release](43_SUBMISSION_RELEASE.md) for the current candidate and deployment status.
