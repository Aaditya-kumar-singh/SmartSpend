# Rendered technical diagrams

Open any SVG in a browser. The diagrams remain editable as vector files. Architecture diagrams reflect the deployed Supabase main and separate public evaluator, plus optional Access/local modes. ER sheets are derived from all 16 source migrations; Supabase identity is external, not a D1 table. Each declared FK appears once, grouped by child entity; repeated endpoints denote the same table.

- [01-architecture.svg](01-architecture.svg)
- [02-financial-lifecycle.svg](02-financial-lifecycle.svg)
- [03-deployment-boundary.svg](03-deployment-boundary.svg)
- [04-er-identity-and-controls.svg](04-er-identity-and-controls.svg)
- [05-er-import-and-ledger.svg](05-er-import-and-ledger.svg)
- [06-er-reconciliation.svg](06-er-reconciliation.svg)
- [07-er-classification-and-corrections.svg](07-er-classification-and-corrections.svg)
- [08-er-other-schema-tables.svg](08-er-other-schema-tables.svg)

Schema: 31 tables, 45 foreign keys, 16 migrations. Reporting views and trigger constraints are described in ../database-er-draft.md.
