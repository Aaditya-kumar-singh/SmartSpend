# 45 — Account management and remaining work (2026-12-08)

## Implemented

Accounts now has a dedicated Add account action, loading/error/retry states, explicit empty state, and search by account name, institution or masked identifier with type/currency filters. A shared dialog is used by Accounts and document mapping. Supported types: bank, credit card, cash, wallet and payment gateway; supported currencies come from the existing contract. Optional identifier is restricted to four digits. Ownership must be explicitly confirmed. The existing authenticated GET/POST ledger accounts routes are reused; same-request retries reuse the client UUID and the server returns the existing identical account or a conflict. Successful creation refreshes Accounts and auto-selects the new account when created from mapping. No bank connection or fabricated balances. Direct creation on the new Accounts screen is disabled for the shared public evaluator; this is a UI restriction, not a change to the public demo's mutation permissions.

No schema, endpoint, dependency or production financial data change. Account name/institution editing was added in the subsequent update; archiving, merging, deletion and currency/type changes are not implemented. These require separately reviewed safeguards for linked sources, account identity, audit and versioned reports. Existing account list APIs are limited to 200 results; the UI now discloses that boundary but does not implement server pagination.

## Verified

- TypeScript pass, 117/117 unit tests, 13/13 Node SQLite checks.
- 95/95 isolated Chrome checks, all ten workspace routes, auth screens, navigation styles, themes, typography and populated flows. Account creation tests cover initial fetch error/retry, cancellation, required ownership, failed POST/retry using identical ID, masked display, reload, type/currency/search filters, 320/390/1440 layout, and shared mapping form creation/automatic selection. API and provider responses intercepted; zero remote writes.
- Actual Hono API and all migrations with local D1 adapter: 9/9 Supabase auth/isolation groups (60 mocked provider calls), including all 51 operations denying anonymous requests, account validation, identical replay, conflict and workspace isolation. Not live two-user acceptance.
- Separate hosted public evaluator read-only: 15/15 financial checks across 29 GET requests on retry; first pass 14/15 due to a fetch failure in currency separation. No financial writes. Main auth preflight: expected anonymous 401; email and Google enabled; signup enabled. No disposable real sessions acquired.
- Previous application revision 37c13a0 had a successful native Cloudflare build. New revision deployment is a separate gate.

## Follow-up: account metadata editing

Added a dedicated Edit dialog and PATCH /api/v1/ledger/accounts/{id}. Only the account display name and institution can change; required reason, expected revision, workspace scope, atomic audit, and ledger version increment protect concurrent reports. No-op updates do not increment revision or produce duplicate audit events; stale edits return 409. The public demo cannot edit account metadata. Currency, type, identifiers, ownership and existing statement/transaction links are immutable. No schema change or new dependencies. Latest: 96/96 isolated browser checks, 117/117 unit tests, 13/13 SQLite schema checks, 10/10 mocked-provider auth/isolation groups, 52/52 runtime-reviewed API operations and 63/63 successful status schemas; 141 synthetic financial requests and 118 mocked authentication checks. Production deployment and live signed-in workflow remain separate.

## Follow-up: archival and account pagination

Account archival and restoration are now implemented through the existing revision-checked PATCH route, with audit reasons and ledger snapshot invalidation. Migration 0016 adds a reversible archived flag (existing accounts default active) and a database trigger that prevents new document mappings against archived accounts even during a race. Existing mappings can finish and their exact replay remains valid. Financial records, amounts and historical reporting are unchanged. The account API uses stable ID cursors, 200 rows per page; the shared loader follows pages with duplicate and cursor checks, a 10,000-account safety bound, and alphabetical display sorting. Accounts, mapping, classification and large analytics selectors use the complete list. Archived accounts remain available to historical reports and are excluded from new mapping choices, except the currently mapped account. No new dependencies or destructive account deletion.

Verification: 97/97 isolated browser checks, 117/117 unit tests, 13/13 original schema checks, 12/12 local mocked-provider auth/isolation groups (82 provider calls, including 205-account pagination and linked-record archive/restore), 52 API operations, 63 observed success statuses, 143 runtime requests, 118 mocked auth contract checks. Production additive migration 0016 applied successfully after verifying the exact dedicated D1 binding and recovery bookmark. Migration listing confirmed no outstanding migrations. No production financial rows were edited or deleted. Public evaluator is unchanged; actual signed-in acceptance deferred by owner. Native deployment of the new frontend/Worker is verified separately.

## Remaining work and priority

| Priority | Item | Status / next action |
|---|---|---|
| P1 | Account metadata editing | Implemented; revision-checked PATCH, audit and ledger snapshot invalidation; isolated tests passed. |
| P1 | Account archival | Implemented; reversible lifecycle, audited reasons and database mapping guard. Production schema applied; release verification separate. |
| P1 | Account-list completeness | Implemented; stable ID cursor (200/page) and shared bounded loader used across account selectors. Verified 205 accounts locally. |
| P1 | Actual authenticated two-user workflow | Deferred at owner's request; first login succeeded, second failed before any financial test checkpoint. Actual full workflow not accepted. |
| P1 | Assignment handoff | Public repo and demo ready at documented synthetic scope; external submission remains unverified. Refresh supplementary archive after the final code revision. |
| P2 | Real provider acceptance | Actual Google/email/recovery delivery, consent audience, session expiration/revocation; default SMTP limits remain. |
| P2 | Optional financial bonuses | Recurring and unusual spending suggestions, monthly CSV and manual FX implemented; focused hosted acceptance pending. Automated FX consolidation not implemented. |
| P2 | Production hardening | Resource and concurrency bounds, independent extraction/OCR limits, retention/backup/remote restore, accessibility and formal API validation. |
| P3 | Additional product features outside original assignment | Manual transaction creation, budgeting, goals, live bank integration, automatic FX and complete account lifecycle are future scope, not missing mandatory assignment requirements. |

The original requirements crosswalk is [33_ASSIGNMENT_STATUS.md](33_ASSIGNMENT_STATUS.md). The original assignment is not re-opened during this source audit; the existing crosswalk and current tests are used. No claim of exhaustive testing, full accessibility or production certification. Custom project-local skill router unavailable; source inspection, existing contracts, TypeScript and Chrome verification used.
