# 05: Logical data model

**Current status (2026-12-07):** source migration chain through 0016, main production 16 migrations; 0012 discard tombstones, 0013 aggregate raw counters, 0014 Supabase workspace defaults and audit actor, 0015 ten-workspace cap and shared budgets; 0016 adds accounts.archived and prevents new mappings to archived accounts. Current [physical ER inventory](../qa-independent/database-er-draft.md) and [rendered diagrams](../qa-independent/diagrams/README.md) cover all 16 migrations, 31 tables, 45 foreign keys, 2 views, 15 named indexes and 73 triggers. SQLite integrity passed with zero FK violations. The earlier descriptions below record the staged design. Use the current physical ER inventory for actual schema relationships. See [33_ASSIGNMENT_STATUS.md](33_ASSIGNMENT_STATUS.md).
All entities workspace scoped, UUID keys, UTC timestamps, revisions on mutable rows. SQLite UUID/date/timestamp TEXT, checked INTEGER amount_minor, canonical decimal rate TEXT; JSON TEXT validated. Initial D1 migration 0001_core.sql applied locally: 16 application tables. Migration 0008 adds classification rules (including merchant alias-only rules), independent classification state, settings version and atomic classification commands; default categories seeded. Centralized review items and FX tables remain planned. Migrations 0005–0007 implement overlap decisions, reconciliation links, reversal decisions, gateway batches and members, metric view and document review-status guard. Migrations 0002–0004 add verified-source and staging guards, local workspace and versioned normalized evidence. Stage 3 approval uses a single D1 trigger-backed command with atomic canonical ledger/source/audit writes. Authorized deletion remains implementation work. Reconciliation commands use trigger-backed atomic validation, source/ledger/audit changes and allocation caps.

| Entity | Key fields |
|---|---|
| workspaces | id, name, reporting currency |
| accounts | institution, masked ID, type, currency, ownership confirmed; last4 not unique |
| documents | verified hash nullable until finalized, filename, MIME, bytes, account, type, periods/balances/status; unique(workspace,sha256) |
| document_chunks | workspace/document/ordinal unique, BLOB <=131072, length, sha256 |
| import_jobs | document, generation, profile version, state, counts, revision, error; client-resumable |
| workspace_usage | reserved/retained bytes, canonical row count, ledger_version; atomic caps |
| parser_profiles | institution/type, mapping/date/sign/locale, immutable version |
| raw_transactions | document/generation, locator JSON, raw fields/text; unique(document,generation,locator key) |
| staged_transactions | initial schema; not used by Stage 3 normalization |
| document_mappings | document/version, account, selected header, config, expected revision, state and balance evidence; maximum five versions before approval |
| normalized_rows | document/version/raw id, disposition, normalized date/amount/balance/reference and reason; immutable snapshot |
| ledger_approvals | raw id unique, version, canonical transaction id, confirmed type and reason; trigger creates transaction, source and audit atomically |
| transactions | stable ID, account, transaction/posting/value date, original/effective description, merchant, signed amount_minor INTEGER, currency, type, category, payment_method, reference, review_status, extraction/classification confidence, revision, superseded_by |
| transaction_sources | canonical ID, raw_id unique, link reason, active |
| categories | scoped unique normalized name, archive |
| merchants | canonical name, deterministic normalized merchant key; aliases expressed as scoped rules |
| classification_rules | exact/whole-phrase narration, type/account scope, priority, category and/or canonical merchant, enabled |
| classification_state | independent metadata revision, source and explanation per transaction |
| classification_settings | rule/category configuration version |
| classification_commands | bounded atomic audited metadata updates, expected settings/row versions |
| overlap_decisions | source document/version/raw ID, canonical ID and revision, duplicate/distinct, reason, state, undo reason |
| reconciliation_links | pair kind, outgoing/incoming IDs and revisions, positive allocated_minor, reason, state |
| reversal_decisions | normalized row, original ID/revision, reversal canonical ID, reason, state; undone reversal is pending |
| gateway_batches / gateway_batch_members | confirmed payout link, selected component IDs and active membership uniqueness, reason, state |
| ledger_metric_rows (view) | approved canonical records, linked reversal-aware gross/refund/expense-reversal/net-income contributions |
| review_items | exactly one staged/transaction/group ref, severity, reason, state |
| audit_events | actor/entity/action/before/after/reason/time/correlation |
| fx_rates | provider, pair, requested/effective date, rate decimal TEXT, version |
| idempotency_requests | workspace/operation/key unique, payload hash, response |

~~~mermaid
erDiagram
 ACCOUNTS ||--o{ DOCUMENTS : contains
 DOCUMENTS ||--o{ IMPORT_JOBS : resumes
 DOCUMENTS ||--o{ DOCUMENT_CHUNKS : preserves
 DOCUMENTS ||--o{ RAW_TRANSACTIONS : preserves
 DOCUMENTS ||--o{ DOCUMENT_MAPPINGS : versions
 DOCUMENT_MAPPINGS ||--o{ NORMALIZED_ROWS : produces
 RAW_TRANSACTIONS ||--o{ NORMALIZED_ROWS : maps
 NORMALIZED_ROWS ||--o| LEDGER_APPROVALS : approves
 RAW_TRANSACTIONS ||--o| TRANSACTION_SOURCES : links
 TRANSACTIONS ||--o{ TRANSACTION_SOURCES : evidenced_by
 ACCOUNTS ||--o{ TRANSACTIONS : holds
 TRANSACTIONS ||--o{ RECONCILIATION_LINKS : participates
 NORMALIZED_ROWS ||--o{ OVERLAP_DECISIONS : reviewed
 TRANSACTIONS ||--o{ REVERSAL_DECISIONS : reverses
 RECONCILIATION_LINKS ||--o{ GATEWAY_BATCHES : settles
 GATEWAY_BATCHES ||--o{ GATEWAY_BATCH_MEMBERS : contains
~~~
Locator CSV logical record/physical line; Excel sheet/row; PDF page/bbox/ordinal. Raw immutable except authorized deletion. Merge supersedes, reassigns source links atomically with audit; undo. No unique date/amount/merchant fingerprint; reference unique only if issuer guarantees. Index workspace/account/date, status/date, currency/amount/date, jobs generation/state. Composite scoped FK, CHECK typeof integer, bounds/nonzero and direction/type. D1 batch constraint/trigger assertions for revisions, allocation and quotas; stale command aborts whole batch. Immutable finalized chunks; no row locks. Null not arbitrary zero.

No cross-workspace access.


Budget/goal planning is browser-local; no budget/goal or persistent FX table is currently implemented. Manual entries are labeled original CSV evidence. The schema inventory is generated from all 16 migrations (31 tables, 45 foreign keys, 73 triggers).
