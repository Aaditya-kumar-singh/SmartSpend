# SmartSpend — physical ER diagram draft

Historical inventory generated from SQLite introspection after applying 13 migrations to a fresh in-memory database. Current authenticated main uses 15 migrations, including Supabase workspace defaults/cap and aggregate storage guards; regenerate schema inventory and diagrams before final submission. See ../docs/33_ASSIGNMENT_STATUS.md. Every relation below is a declared FK, not an inferred join. Solid lines indicate identifying relationships (FK columns included in the child primary key); dashed lines indicate non-identifying relationships. Parent optionality follows column nullability (conservative for composite keys); child max-one follows unconditional unique key coverage; trigger-enforced constraints and partial indexes may further restrict cardinality. Logical audit entity references and reporting views are separate.

## Identity and controls

```mermaid
erDiagram
  WORKSPACES
  WORKSPACE_USAGE
  CURRENCIES
  ACCOUNTS
  CATEGORIES
  MERCHANTS
  PARSER_PROFILES
  AUDIT_EVENTS
  IDEMPOTENCY_REQUESTS
  CLASSIFICATION_SETTINGS
  CURRENCIES ||..o{ ACCOUNTS : "currency"
  WORKSPACES ||--o{ ACCOUNTS : "workspace_id"
  WORKSPACES ||--o{ AUDIT_EVENTS : "workspace_id"
  WORKSPACES ||--o{ CATEGORIES : "workspace_id"
  WORKSPACES ||--o| CLASSIFICATION_SETTINGS : "workspace_id"
  WORKSPACES ||--o{ IDEMPOTENCY_REQUESTS : "workspace_id"
  WORKSPACES ||--o{ MERCHANTS : "workspace_id"
  WORKSPACES ||--o{ PARSER_PROFILES : "workspace_id"
  WORKSPACES ||--o| WORKSPACE_USAGE : "workspace_id"
  CURRENCIES ||..o{ WORKSPACES : "reporting_currency"
```

## Import and ledger

```mermaid
erDiagram
  DOCUMENTS
  DOCUMENT_CHUNKS
  IMPORT_JOBS
  RAW_TRANSACTIONS
  STAGED_TRANSACTIONS
  DOCUMENT_MAPPINGS
  NORMALIZED_ROWS
  LEDGER_APPROVALS
  TRANSACTIONS
  TRANSACTION_SOURCES
  ACCOUNTS
  WORKSPACES
  PARSER_PROFILES
  MERCHANTS
  CATEGORIES
  CURRENCIES
  DOCUMENTS ||--o{ DOCUMENT_CHUNKS : "workspace_id, document_id"
  RAW_TRANSACTIONS ||..o{ DOCUMENT_MAPPINGS : "workspace_id, header_id"
  ACCOUNTS ||..o{ DOCUMENT_MAPPINGS : "workspace_id, account_id"
  DOCUMENTS ||--o{ DOCUMENT_MAPPINGS : "workspace_id, document_id"
  ACCOUNTS |o..o{ DOCUMENTS : "workspace_id, account_id"
  WORKSPACES ||--o{ DOCUMENTS : "workspace_id"
  PARSER_PROFILES |o..o{ IMPORT_JOBS : "workspace_id, profile_id, profile_version"
  DOCUMENTS ||--o{ IMPORT_JOBS : "workspace_id, document_id"
  NORMALIZED_ROWS ||..o| LEDGER_APPROVALS : "workspace_id, document_id, version, raw_id"
  RAW_TRANSACTIONS ||--o{ NORMALIZED_ROWS : "workspace_id, raw_id"
  DOCUMENT_MAPPINGS ||--o{ NORMALIZED_ROWS : "workspace_id, document_id, version"
  IMPORT_JOBS ||..o{ RAW_TRANSACTIONS : "workspace_id, document_id, generation"
  RAW_TRANSACTIONS ||..o| STAGED_TRANSACTIONS : "workspace_id, raw_id"
  TRANSACTIONS ||..o{ TRANSACTION_SOURCES : "workspace_id, transaction_id"
  RAW_TRANSACTIONS ||--o| TRANSACTION_SOURCES : "workspace_id, raw_id"
  TRANSACTIONS |o..o{ TRANSACTIONS : "workspace_id, superseded_by"
  MERCHANTS |o..o{ TRANSACTIONS : "workspace_id, merchant_id"
  CATEGORIES |o..o{ TRANSACTIONS : "workspace_id, category_id"
  ACCOUNTS ||..o{ TRANSACTIONS : "workspace_id, account_id, currency"
  CURRENCIES ||..o{ TRANSACTIONS : "currency"
```

## Reconciliation

```mermaid
erDiagram
  OVERLAP_DECISIONS
  RECONCILIATION_LINKS
  REVERSAL_DECISIONS
  GATEWAY_BATCHES
  GATEWAY_BATCH_MEMBERS
  TRANSACTIONS
  NORMALIZED_ROWS
  TRANSACTIONS ||--o{ GATEWAY_BATCH_MEMBERS : "workspace_id, transaction_id"
  GATEWAY_BATCHES ||--o{ GATEWAY_BATCH_MEMBERS : "workspace_id, batch_id"
  RECONCILIATION_LINKS ||..o{ GATEWAY_BATCHES : "workspace_id, payout_link_id"
  TRANSACTIONS ||..o{ OVERLAP_DECISIONS : "workspace_id, transaction_id"
  NORMALIZED_ROWS ||..o{ OVERLAP_DECISIONS : "workspace_id, document_id, version, raw_id"
  TRANSACTIONS ||..o{ RECONCILIATION_LINKS : "workspace_id, right_id"
  TRANSACTIONS ||..o{ RECONCILIATION_LINKS : "workspace_id, left_id"
  TRANSACTIONS ||..o{ REVERSAL_DECISIONS : "workspace_id, original_id"
  NORMALIZED_ROWS ||..o{ REVERSAL_DECISIONS : "workspace_id, document_id, version, raw_id"
```

## Classification and corrections

```mermaid
erDiagram
  CLASSIFICATION_RULES
  CLASSIFICATION_STATE
  CLASSIFICATION_COMMANDS
  TRANSACTION_CORRECTIONS
  SOURCE_CORRECTIONS
  CATEGORIES
  ACCOUNTS
  TRANSACTIONS
  NORMALIZED_ROWS
  CATEGORIES |o..o{ CLASSIFICATION_RULES : "workspace_id, category_id"
  ACCOUNTS |o..o{ CLASSIFICATION_RULES : "workspace_id, account_id"
  TRANSACTIONS ||--o| CLASSIFICATION_STATE : "workspace_id, transaction_id"
  NORMALIZED_ROWS ||..o| SOURCE_CORRECTIONS : "workspace_id, document_id, version, raw_id"
  TRANSACTIONS ||..o{ TRANSACTION_CORRECTIONS : "workspace_id, transaction_id"
```

## Other schema tables

```mermaid
erDiagram
  DOCUMENT_DISCARDS
  WORKSPACES
  WORKSPACES ||--o{ DOCUMENT_DISCARDS : "workspace_id"
```

## Full foreign-key inventory

| Child | Columns | Parent | Columns | Delete action |
|---|---|---|---|---|
| accounts | currency | currencies | code | NO ACTION |
| accounts | workspace_id | workspaces | id | NO ACTION |
| audit_events | workspace_id | workspaces | id | NO ACTION |
| categories | workspace_id | workspaces | id | NO ACTION |
| classification_rules | workspace_id, category_id | categories | workspace_id, id | NO ACTION |
| classification_rules | workspace_id, account_id | accounts | workspace_id, id | NO ACTION |
| classification_settings | workspace_id | workspaces | id | NO ACTION |
| classification_state | workspace_id, transaction_id | transactions | workspace_id, id | NO ACTION |
| document_chunks | workspace_id, document_id | documents | workspace_id, id | NO ACTION |
| document_discards | workspace_id | workspaces | id | NO ACTION |
| document_mappings | workspace_id, header_id | raw_transactions | workspace_id, id | NO ACTION |
| document_mappings | workspace_id, account_id | accounts | workspace_id, id | NO ACTION |
| document_mappings | workspace_id, document_id | documents | workspace_id, id | NO ACTION |
| documents | workspace_id, account_id | accounts | workspace_id, id | NO ACTION |
| documents | workspace_id | workspaces | id | NO ACTION |
| gateway_batch_members | workspace_id, transaction_id | transactions | workspace_id, id | NO ACTION |
| gateway_batch_members | workspace_id, batch_id | gateway_batches | workspace_id, id | NO ACTION |
| gateway_batches | workspace_id, payout_link_id | reconciliation_links | workspace_id, id | NO ACTION |
| idempotency_requests | workspace_id | workspaces | id | NO ACTION |
| import_jobs | workspace_id, profile_id, profile_version | parser_profiles | workspace_id, id, version | NO ACTION |
| import_jobs | workspace_id, document_id | documents | workspace_id, id | NO ACTION |
| ledger_approvals | workspace_id, document_id, version, raw_id | normalized_rows | workspace_id, document_id, version, raw_id | NO ACTION |
| merchants | workspace_id | workspaces | id | NO ACTION |
| normalized_rows | workspace_id, raw_id | raw_transactions | workspace_id, id | NO ACTION |
| normalized_rows | workspace_id, document_id, version | document_mappings | workspace_id, document_id, version | NO ACTION |
| overlap_decisions | workspace_id, transaction_id | transactions | workspace_id, id | NO ACTION |
| overlap_decisions | workspace_id, document_id, version, raw_id | normalized_rows | workspace_id, document_id, version, raw_id | NO ACTION |
| parser_profiles | workspace_id | workspaces | id | NO ACTION |
| raw_transactions | workspace_id, document_id, generation | import_jobs | workspace_id, document_id, generation | NO ACTION |
| reconciliation_links | workspace_id, right_id | transactions | workspace_id, id | NO ACTION |
| reconciliation_links | workspace_id, left_id | transactions | workspace_id, id | NO ACTION |
| reversal_decisions | workspace_id, original_id | transactions | workspace_id, id | NO ACTION |
| reversal_decisions | workspace_id, document_id, version, raw_id | normalized_rows | workspace_id, document_id, version, raw_id | NO ACTION |
| source_corrections | workspace_id, document_id, version, raw_id | normalized_rows | workspace_id, document_id, version, raw_id | NO ACTION |
| staged_transactions | workspace_id, raw_id | raw_transactions | workspace_id, id | NO ACTION |
| transaction_corrections | workspace_id, transaction_id | transactions | workspace_id, id | NO ACTION |
| transaction_sources | workspace_id, transaction_id | transactions | workspace_id, id | NO ACTION |
| transaction_sources | workspace_id, raw_id | raw_transactions | workspace_id, id | NO ACTION |
| transactions | workspace_id, superseded_by | transactions | workspace_id, id | NO ACTION |
| transactions | workspace_id, merchant_id | merchants | workspace_id, id | NO ACTION |
| transactions | workspace_id, category_id | categories | workspace_id, id | NO ACTION |
| transactions | workspace_id, account_id, currency | accounts | workspace_id, id, currency | NO ACTION |
| transactions | currency | currencies | code | NO ACTION |
| workspace_usage | workspace_id | workspaces | id | NO ACTION |
| workspaces | reporting_currency | currencies | code | NO ACTION |

## Reporting views

- ledger_metric_rows
- reporting_allocations

Views are derived queries, not independent tables. SQL, indexes, column flags and trigger definitions are retained in schema-source-inventory.json. Equivalent source-derived SVG relationship sheets are in diagrams/ and rendered successfully in Chrome; Mermaid source is retained without external Mermaid-renderer verification.
