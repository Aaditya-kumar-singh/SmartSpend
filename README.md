# SmartSpend — project foundation
Status: assignment demonstration ready at tested synthetic scope (2026-12-07); final revision and submission gates remain. **Start with [Current assignment status (all requirements and bonuses)](docs/33_ASSIGNMENT_STATUS.md).** [Main authenticated pilot](https://smartspend-qa-261206.kumaraaditya324.workers.dev) uses dedicated Supabase Auth and a separate D1 database (15 migrations, ten-workspace limit, three initialized confirmed identities). [Populated synthetic evaluator](https://smartspend-e2e-261206.kumaraaditya324.workers.dev/#analytics) remains public without login (13 migrations). Earlier hosted seven-file import completed 462 requests; latest public financial15/15, export6/6, document9/9 checks passed. Latest recorded main build/typecheck and 97/97 units, mocked auth/isolation9/9 groups, live auth entry6/6 and form9/9 passed. Complete real authenticated financial workflow and two-identity live isolation remain pending. Read the [Evaluator guide](qa-independent/EVALUATOR_GUIDE.md), [API revision status](docs/31_CURRENT_API_AND_EVALUATION.md), [Supabase setup](docs/32_SUPABASE_AUTH.md), [Acceptance checklist](qa-independent/FINAL_ACCEPTANCE_CHECKLIST.md) and [Submission checklist](docs/21_SUBMISSION.md). Current 51-operation API contract covers Supabase bearer auth; 140 isolated financial requests, 116 mocked-provider auth checks and 62 observed success statuses passed. All15 migrations introspected and eight updated SVGs rendered. See [authenticated acceptance](docs/34_AUTHENTICATED_ACCEPTANCE.md) for the prepared two-test-user runner; real session execution pending. Current auth-version clean extraction: 198 installed dependencies match locked versions, all309 metadata entries complete, npm ls and audit exit0; npm ci exit unconfirmed and fresh clean tests/build blocked by RAM. Runtime notices refreshed. Source-only r3 packaging uses scripts/package-current-source.ps1 and external manifest. See [current clean release report](qa-independent/audit-reports/current-clean-release-2026-12-07.md). GitHub published; public accessibility verified without credentials (previous private status historical); actual evaluator submission pending. [Native Cloudflare Builds setup](docs/35_CLOUDFLARE_BUILDS.md) prepared; dashboard repository connection and first native cloud build verified (5703879, active Workera83a50b8; same D1 and Supabase). Individual logs not independently accessible; no local production rebuild required. No local rebuild needed for subsequent configured cloud builds. No personal financial data during pilot. No paid services activated. [22_CLOUDFLARE_FREE.md](docs/22_CLOUDFLARE_FREE.md) controls hosting; 03_FINANCIAL_RULES controls economic semantics. Root deployment config remains locked; do not reuse unrelated or prior private databases. Historical reports preserve earlier evidence.

| Document | Purpose |
|---|---|
| [01 Research](docs/01_RESEARCH.md) | Evidence and alternatives |
| [02 Requirements](docs/02_REQUIREMENTS.md) | Assignment traceability |
| [03 Financial rules](docs/03_FINANCIAL_RULES.md) | Exact money and reporting |
| [04 Architecture](docs/04_ARCHITECTURE.md) | System and worker |
| [05 Data model](docs/05_DATA_MODEL.md) | Entities and constraints |
| [06 Ingestion](docs/06_INGESTION.md) | Parser design |
| [07 Reconciliation](docs/07_RECONCILIATION.md) | Matching and transfers |
| [08 Categorization/AI](docs/08_CATEGORIZATION_AI.md) | Rules and safe AI |
| [09 API](docs/09_API.md) | Contract |
| [10 Analytics/export](docs/10_ANALYTICS_EXPORT.md) | Metrics and files |
| [11 Design system](docs/11_DESIGN_SYSTEM.md) | Reference-led UI |
| [12 UI/UX](docs/12_UI_UX.md) | Screens and flows |
| [13 Security](docs/13_SECURITY.md) | Privacy and threats |
| [14 Integrations](docs/14_INTEGRATIONS.md) | Public APIs |
| [15 Testing](docs/15_TESTING.md) | Gates and cases |
| [16 Dataset](docs/16_DATASET.md) | Synthetic fixtures |
| [17 Development](docs/17_DEVELOPMENT.md) | Planned setup |
| [18 Deployment](docs/18_DEPLOYMENT.md) | Demo runbook |
| [19 Roadmap](docs/19_ROADMAP.md) | Milestones |
| [20 Decisions/risks](docs/20_DECISIONS_RISKS.md) | ADR register |
| [21 Submission](docs/21_SUBMISSION.md) | Handoff checklist |
| [22 Cloudflare Free](docs/22_CLOUDFLARE_FREE.md) | Hosting limits and storage |
| [23 Stage 1 verification](docs/23_STAGE1_VERIFICATION.md) | Executed local checks and remaining gates |
| [24 Stage 2 verification](docs/24_STAGE2_VERIFICATION.md) | Document import and source-integrity evidence |
| [25 Stage 3 verification](docs/25_STAGE3_VERIFICATION.md) | Normalization, balances and ledger approval evidence |
| [26 Stage 4 verification](docs/26_STAGE4_VERIFICATION.md) | Reconciliation, reversals and settlement evidence |
| [27 Stage 5 verification](docs/27_STAGE5_VERIFICATION.md) | Categorization, merchant aliases and rule verification |
| [28 Stage 6 verification](docs/28_STAGE6_VERIFICATION.md) | Reporting, export and UI implementation evidence; remaining browser gates |
| [29 Review and correction verification](docs/29_REVIEW_CORRECTIONS.md) | Audited corrections, readiness and sample submission evidence |
| [30 Authentication and isolation](docs/30_AUTH_ISOLATION.md) | Historical Access design and tests |
| [31 API and evaluation](docs/31_CURRENT_API_AND_EVALUATION.md) | Financial API and authentication revision status |
| [32 Supabase authentication](docs/32_SUPABASE_AUTH.md) | Current authenticated main pilot |
| [33 Assignment status](docs/33_ASSIGNMENT_STATUS.md) | Canonical requirements, evidence, remaining tasks and bonus features |
| [34 Authenticated acceptance](docs/34_AUTHENTICATED_ACCEPTANCE.md) | Real two-identity hosted QA runner and safe preflight |
| [35 Cloudflare Builds](docs/35_CLOUDFLARE_BUILDS.md) | Native GitHub cloud build and guarded deployment setup |
| [36 Bonus acceptance](docs/36_BONUS_ACCEPTANCE.md) | Spending insights, monthly CSV and historical FX verification |

## Local development

Prerequisite: Node >=22.12 (verified Node 24.22.1). In PowerShell, run `npm ci --ignore-scripts`, copy `.dev.vars.example` to `.dev.vars` if missing, then `npm run db:migrate:local` and `npm run dev`. Open http://127.0.0.1:5173/. Run `npm run typecheck`, `npm test`, `npm run test:db`, `npm run build`. The Node SQLite test script requires a runtime supporting node:sqlite; use Node 24 for this project. Stop the server with Ctrl+C. CSV/XLS/XLSX/text-PDF import, original-file retrieval and raw preview available locally. Confirmed per-document mappings, balance checks, individual approval, approved ledger, duplicate/distinct review, pair links, linked reversals, gateway batch validation, decision history and basic reconciliation totals are available. Categorization supports reviewed deterministic suggestions, manual and bulk assignments, scoped exact/phrase rules, merchant aliases, custom category creation/archive and audit. A centralized review queue and audited transaction/source corrections are available within balance and reconciliation guards. Run `node scripts/test-review.mjs` for isolated API checks. The synthetic sample pack is in `samples/`. Access JWT verification and identity-scoped workspaces are implemented; private hosted acceptance remains pending. The explicitly configured public synthetic demo does not require authentication. Run `node scripts/test-auth.mjs` for the historical Access path and `node scripts/test-supabase-auth.mjs` for mocked-provider Supabase isolation; see [current Supabase authentication](docs/32_SUPABASE_AUTH.md). Browser/API integration tests: `npx playwright test` (installed Chrome required; separate local D1 persistence; configurable SMARTSPEND_TEST_PORT (default 5175)). The checked-in Wrangler database ID is a local placeholder; do not deploy or replace it with an unrelated database. The checked-in default remote mode is locked, workers.dev and preview URLs disabled; explicit hosted configs select the separate authenticated main and public synthetic evaluator modes. See [Stage 1 verification](docs/23_STAGE1_VERIFICATION.md).

Bonus update: [recurring purchases, unusual spending, monthly reports and manual historical FX](docs/36_BONUS_ACCEPTANCE.md) implemented locally, with 110/110 unit tests and TypeScript validation. Browser/hosted verification pending; no automatic FX rate service. Read AGENTS.md before coding. Record actual changes in CHANGELOG.md. All plans require implementation testing.
