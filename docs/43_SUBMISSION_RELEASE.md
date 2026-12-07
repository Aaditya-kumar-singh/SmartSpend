# 43 — Submission release and verification

Updated 2026-12-08 (IST). Current candidate includes audited account lifecycle/pagination, extended finance, the separately committed English scanned-PDF OCR feature and the local Setu synthetic bank connector. The original assignment rubric and seven-statement golden dataset remain unchanged. This document is the current release entry point; dated stage reports remain historical.

## Deliverables

- [Public source repository](https://github.com/Aaditya-kumar-singh/SmartSpend) and [README/setup](../README.md).
- [Populated public synthetic evaluator](https://smartspend-e2e-261206.kumaraaditya324.workers.dev/#analytics) and [authenticated main](https://smartspend-qa-261206.kumaraaditya324.workers.dev).
- [Assignment crosswalk](33_ASSIGNMENT_STATUS.md), [submission checklist](21_SUBMISSION.md), [evaluator guide](../qa-independent/EVALUATOR_GUIDE.md), [walkthrough](../qa-independent/FINAL_DEMO.md), [acceptance checklist](../qa-independent/FINAL_ACCEPTANCE_CHECKLIST.md).
- [Current API](../qa-independent/openapi.current.json), [architecture and ER diagrams](../qa-independent/diagrams/README.md), [sample statements](../samples/input), [expected outputs](../samples/expected), [third-party notices](../THIRD_PARTY_NOTICES.md).
- [Extended finance](EXTENDED_FINANCE.md), [OCR implementation](OCR_IMPLEMENTATION.md), [bank sandbox setup](BANK_CONNECTIVITY_SANDBOX.md), [account lifecycle](45_ACCOUNT_MANAGEMENT_AND_REMAINING.md).

## Evidence and boundaries

| Gate | Result | Scope |
|---|---|---|
| TypeScript | Pass | Combined extended-finance and OCR source |
| Unit tests | 138/138, 14 files | Combined source |
| Isolated Chrome | 100/100, zero page errors/unexpected API requests | Prior extended-finance run before OCR merge; mocked API/auth and historical rates |
| Dedicated OCR | Real Chrome image-only/mixed synthetic PDFs; 17-request isolated Hono scenario, 15-request blocked low-confidence scenario | Separate committed OCR implementation; see OCR report |
| SQLite | 13/13 original schema checks | Node SQLite, not remote D1 |
| Fixture integrity | 24/24 | Golden source hashes, expected ledger and totals |
| API contract | 52 operations / 47 paths; 63 observed success statuses; 143 financial requests and 118 mocked auth checks | Earlier runtime contract; current structural verification passed, not formal standards conformance |
| Account lifecycle | 12/12 mocked auth groups, archive/restore, 205 accounts | Earlier isolated acceptance; production migration 0016 successfully applied |
| Schema inventory | 16 migrations, 31 tables, 45 foreign keys, 2 views, 15 named indexes, 73 triggers; integrity ok, zero FK violations | Fresh in-memory introspection |
| Diagrams | 8/8 Chrome rendering/viewport checks | Source-derived SVGs; not accessibility certification |
| Bank sandbox | 6/6 Node mock tests | Local operator tool; no actual provider or live bank call |
| Dependencies | 319 lock entries, 208 installed Windows, 26 runtime package entries; 17 notice exceptions, zero known runtime vulnerabilities | Current installed tree; not clean-install or legal certification |
| Latest previously verified native build | OCR commit [fa1eb75](https://github.com/Aaditya-kumar-singh/SmartSpend/commit/fa1eb75fd81e0fd897f564be6f249d7d95c085e0) completed successfully | GitHub Workers Builds check; subsequent candidate checked separately |

Historical end-to-end evidence: 650 isolated API requests / 5 acceptance checks, 462 hosted synthetic requests / 4 golden checks. Seven statements, 246 raw records (17 metadata), 10 overlaps, 218 approved and one pending. INR net expense 57,210.76 and income 60,000.00; USD net expense 7,985.60 and income 20,000.00. Never add unconverted currencies. Previous read-only hosted financial checks 15/15, export 6/6, document 9/9.

## Release scope and known limitations

The mandatory assignment is ready for demonstration at its documented synthetic scope. Optional extended features do not change the original ledger or golden sample. FX is a reference estimate; missing exact-date rates suppress converted totals. Manual entries are user-entered evidence requiring mapping and approval, not bank statements. Budgets/goals are browser-local and not synced or backed up. OCR is bounded English image-only page recognition, not guaranteed universal accuracy. The Setu tool is sandbox-only: actual credentials/provider validation and regulated production onboarding remain outstanding. No paid activation.

The user deferred the actual two-user authenticated test after the second identity failed sign-in before financial testing. Do not claim real user isolation acceptance based on mocked provider tests. Email delivery/recovery, focused hosted bonus verification, accessibility, full performance/concurrency and remote recovery remain separate quality gates. Public evaluator is shared, synthetic only and may have an older UI. Actual delivery to evaluator is still pending; no grade or production certification claimed.

## Reproduction and distribution

Run README setup from a fresh checkout (Node 24 recommended). Run unit, SQLite, fixture, browser and dedicated OCR tests sequentially. Native Cloudflare Builds deploys main; no local production rebuild or remote financial data mutation required. Root configuration remains locked, with separate main/evaluator bindings. Supplemental ZIP/manifest is generated from the exact reviewed committed tree with scripts/package-current-source.ps1 in a detached worktree; existing historical archives do not represent this candidate.

The documentation refresh uses the existing reviewed assignment crosswalk and current source/test evidence; original PDF was not re-opened for a new rubric interpretation. Project-local custom skill router/registry not available. Source inspection, test execution, editorial consistency checks and schema regeneration were used. Unrelated parallel edits are excluded from the release.
