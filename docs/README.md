# SmartSpend documentation

Use this page to find the current instructions, design decisions and test results. The numbered documents also preserve earlier design and testing records. They are useful for understanding how the application developed, but an older "pending" status is not necessarily a current failure.

## Start here

| I want to... | Read this |
| --- | --- |
| Review the assignment submission | [Submission guide](SUBMIT_THIS.md) |
| Watch the recording | [Demo video](https://drive.google.com/file/d/1xnnQVSyjlwc5gFp5eWXEKFqcb0MxSTAK/view?usp=sharing) |
| Explore the sample workspace | [Public synthetic demo](https://smartspend-e2e-261206.kumaraaditya324.workers.dev/#analytics) |
| Run the project locally | [Project README](../README.md) and [evaluator guide](../qa-independent/EVALUATOR_GUIDE.md) |
| Check assignment requirements and results | [Assignment status](33_ASSIGNMENT_STATUS.md), [current release](43_SUBMISSION_RELEASE.md), [submission checklist](21_SUBMISSION.md) |
| Reproduce the demo | [Walkthrough](../qa-independent/FINAL_DEMO.md), [sample files](../samples/input), [expected output](../samples/expected) |

## Engineering reference

- [Financial rules](03_FINANCIAL_RULES.md): signed amounts, balance checks, refunds, transfers, and reporting.
- [Architecture](04_ARCHITECTURE.md), [data model](05_DATA_MODEL.md), [rendered diagrams](../qa-independent/diagrams/README.md) and [migrations](../migrations): application components and database relationships.
- [Ingestion](06_INGESTION.md), [OCR](OCR_IMPLEMENTATION.md), [mapping recovery](MAPPING_RECOVERY.md) and [statement review](STATEMENT_REVIEW_GUIDANCE.md): how source statements become reviewed ledger entries.
- [Reconciliation](07_RECONCILIATION.md) and [categorization](08_CATEGORIZATION_AI.md): duplicate detection, linked transactions and category rules.
- [Analytics and exports](10_ANALYTICS_EXPORT.md) and [extended finance](EXTENDED_FINANCE.md): reports, currency estimates, budgets and savings goals.
- [Current API reference](../qa-independent/openapi.current.json) and [API overview](31_CURRENT_API_AND_EVALUATION.md). The older [API planning notes](09_API.md) contain superseded routes.
- [Security](13_SECURITY.md), [Supabase authentication](32_SUPABASE_AUTH.md), [development](17_DEVELOPMENT.md) and [deployment](18_DEPLOYMENT.md): local setup, access controls and the current Cloudflare deployment process.
- [Design system](11_DESIGN_SYSTEM.md), [workspace guide](WORKSPACE_GUIDE.md), [personalization](38_PERSONALIZATION.md) and [account management](45_ACCOUNT_MANAGEMENT_AND_REMAINING.md): interface behavior and user settings.

## Verification and history

The [current release report](43_SUBMISSION_RELEASE.md) is the primary reference for the latest documented test results. The [acceptance checklist](../qa-independent/FINAL_ACCEPTANCE_CHECKLIST.md) and [evidence matrix](../qa-independent/SUBMISSION_EVIDENCE_MATRIX.md) map those results to the assignment. The [test strategy](15_TESTING.md) explains the intended acceptance coverage.

The [changelog](../CHANGELOG.md), numbered stage reports and [QA audit reports](../qa-independent/audit-reports) record earlier tests, design changes and deployment incidents. They are kept with their original dates and test scope. See [third-party notices](../THIRD_PARTY_NOTICES.md) for licenses.

Use synthetic statements for evaluation. The current application has not undergone unrestricted production certification. The two-identity live acceptance test, full operational hardening and live bank-provider onboarding remain open. The bank connector is a local synthetic sandbox tool, not a live bank connection.
