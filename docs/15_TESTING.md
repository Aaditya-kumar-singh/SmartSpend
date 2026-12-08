# 15: Test strategy and acceptance
Current suites use Vitest, fast-check, local Node SQLite, isolated Wrangler/D1 API tests and Playwright/Chrome. An earlier application revision passed 117/117 unit tests and 91/91 isolated browser checks, as well as 13/13 SQLite schema checks, 24/24 fixture checks and TypeScript. See the current release for the latest 151/151 unit result and focused browser checks. Native cloud build success and live static/readiness checks verified. Historical golden workflow is independently documented; real authenticated financial acceptance remains pending. See [43_SUBMISSION_RELEASE.md](43_SUBMISSION_RELEASE.md). The matrix below defines acceptance coverage, not a claim that every edge case has passed.
| Test | Acceptance |
|---|---|
| T01 | multi CSV/XLS/XLSX/PDF status, malformed/unsupported |
| T02 | type/account override, unknown review |
| T03 | A/B/C/D mappings, CSV delimiter/BOM/quotes, sheets/serial dates, multiline/repeated PDF header, ambiguous signs/date block |
| T04 | preview, partial approval, disposition counts, invalid excluded |
| T05 | hash, raw/locators and immutable source despite edit |
| T06 | exact common schema, checked minor-unit integers, currency/type/sign |
| T07 | aliases, opaque UPI abstain, user rules future/bulk/conflict |
| T08 | golden metrics and drilldown/filter per currency, pending values |
| T09 | tracker edit/search/bulk/export/stale revision/formula safety |
| T10 | reupload, retries/crash/concurrent, overlap and genuine repeats |
| T11 | card -25000/+25000 settlement neutral; purchases 25000; owned transfer; P2P review |
| T12 | partial/multiple/refund-only/reversal income and expense, cap/undo/late match |
| T13 | clean migration, OpenAPI, readiness, logs, verified runbook |
| T14 | mixed 100–300 unique fixture ledger and independent expected totals |
| T15 | recurring/anomaly explanations, AI provider failure/no mutation |
| T16 | separate FX currencies, billed amount no duplicate, historical/missing |
| T17 | monthly report same scope/version (bonus) |

Properties: exact minor-unit roundtrip, retry idempotency, transfer contribution zero, merge/undo inverse, refund cap, aggregate=contributors, invalid excluded. Concurrency stale generation, zero-row revision update must roll back whole batch, approval double-click, competing match/rollback. Adversarial corrupted/encrypted, missing cache, malformed grouping, different last4 accounts, Unicode, dates/month boundaries. Security limits/traversal/cross-workspace/injection/redacted logs. UI keyboard, 360/768/1024/1440, light/dark/zoom. Metrics extraction precision/recall/amount/date accuracy, false merges, category per-class and abstain, review rate, latency/memory. Targets exact golden money, zero false auto merges/retry duplicates, all source traceable. Report actual results only, no bank-wide generalization. CI lint/typecheck/build/unit/Workers+D1 integration/E2E/migration/security gates. Test chunk missing/out-of-order/conflict/hash mismatch, full source digest and byte-identical download, quota reservation race, pause/reload/resume, rejected staging before finalize, API 404 vs SPA fallback, auth bypass, ledger-version export restart. Measure remote CPU and D1 reads/writes on synthetic fixtures; local emulator does not prove Free CPU compliance. Test <=50 D1 queries and <=100 params/query, tune bounded requests, handle quota exhaustion and error 1102.


## Latest candidate evidence
TypeScript passed; 138/138 unit tests (14 files), 13/13 base SQLite checks, 24/24 fixture integrity checks and 6/6 bank-sandbox tests. The 100/100 isolated Chrome checks were recorded for the extended-finance source before the OCR merge; dedicated real-browser OCR and isolated Hono tests are documented separately. See [submission release](43_SUBMISSION_RELEASE.md).
Bank tests: node --test scripts/test-setu-bank-sandbox.mjs. Dedicated real browser OCR and API runners are in [OCR implementation](OCR_IMPLEMENTATION.md).
