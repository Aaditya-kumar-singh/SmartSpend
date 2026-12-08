# SmartSpend

**Current revision update (8 December 2026):** Application commit `f541b58` passed the native Cloudflare build and live asset checks. Fresh TypeScript, 151/151 unit tests (16 files), 13/13 SQLite, 24/24 fixture checks, 6/6 sandbox mocks, 41-request balance recovery and 15/15 hosted read-only checks passed. Recent focused browser checks: guide 16/16, mapping 8/8, bulk review/highlighting 9/9, discard dialog 5/5. Earlier dated counts and deployment identifiers below are historical, not current combined acceptance. Latest feature details and verification boundaries: [current release](docs/43_SUBMISSION_RELEASE.md).

**A statement-first personal finance workspace for importing, reviewing, reconciling and understanding financial transactions.**

SmartSpend turns CSV, Excel, text-based PDFs and supported English scanned PDF statements into an auditable ledger. It preserves the original evidence, requires explicit review of uncertain records, prevents duplicate counting, and produces explainable financial reports without mixing currencies.

[Live application](https://smartspend-qa-261206.kumaraaditya324.workers.dev) · [Explore the sample workspace](https://smartspend-e2e-261206.kumaraaditya324.workers.dev/#analytics) · [Evaluator guide](qa-independent/EVALUATOR_GUIDE.md) · [Assignment status](docs/33_ASSIGNMENT_STATUS.md) · [Demo recording (MP4)](https://drive.google.com/file/d/1xnnQVSyjlwc5gFp5eWXEKFqcb0MxSTAK/view?usp=sharing)

> Hiring assignment submission candidate. Both hosted environments are pilots for synthetic statements only. The populated evaluator is public and shared: inspect and export its sample data, but do not upload personal statements or modify its golden dataset.

## What you can do

| Area | Capabilities |
|---|---|
| Import and verify | CSV, XLS, XLSX, text-PDF extraction and local English scanned-page OCR; configurable column mapping; resumable source storage; original PDF viewer and raw-row preview |
| Build a ledger | Direct statement-account creation, audited metadata editing, reversible archival and restoration, paginated account loading and filters, exact currency arithmetic, account-aware normalization, balance checks, explicit approvals and source-level audit history |
| Reconcile | Duplicate evidence, owned transfers, card repayments, refunds, reversals and gateway settlements; reviewed matching and undo |
| Categorize | Highlighted rule-based suggestions, merchant aliases, manual and bulk corrections, custom categories |
| Guided review | Contextual page guides, real loading states, suggested source balances/order, row-level mismatch diagnostics, economic type suggestions, explicitly confirmed page-level bulk approval, discard confirmation |
| Analyze and export | Monthly, category, merchant, account and payment breakdowns; transaction filters, CSV/XLSX exports, monthly summary CSV |
| Explore additional insights | Recurring-payment suggestions, unusual-spending explanations, manual or automatic historical FX previews and consolidated currency reports |
| Record and plan | User-entered transactions through the evidence/review pipeline; monthly spending budgets and self-reported savings goals stored in the current browser |
| Bank connectivity | Optional local Setu synthetic sandbox connector; real provider credentials and live regulated onboarding required |
| Personalize | Five palettes, light/dark/system modes, six font-family presets, four text scales, four font-weight profiles, density, macOS-style dock, hamburger menu or icon rail, keyboard shortcuts and reduced-motion support |
| Manage your profile | Supabase email/Google sign-in, editable display name, password recovery and account-menu sign-out |

## Try the project

| Environment | Purpose |
|---|---|
| [Populated evaluator — no login](https://smartspend-e2e-261206.kumaraaditya324.workers.dev/#analytics) | Read-only walkthrough of seven synthetic statements and their reviewed ledger. This deployment may be behind the authenticated application in UI revisions. |
| [Authenticated main application](https://smartspend-qa-261206.kumaraaditya324.workers.dev) | Current UI and import workflow with isolated Supabase identities and dedicated D1 workspaces. Requires an authorized, confirmed account; pilot capacity is limited. |
| Local development | Reproduce the complete workflow with the included fixtures without cloud credentials. |

### Expected sample results

The reviewed golden dataset contains 246 source rows from seven statements, including 17 metadata rows, 10 overlapping candidates, 218 approved transactions and one pending transaction. Amounts below are decimal values in each respective currency.

| Metric | INR | USD |
|---|---:|---:|
| Approved transactions | 178 | 40 |
| Gross expense | 59,333.76 | 7,985.60 |
| Refunds | 2,000.00 | 0.00 |
| Reversals | 123.00 | 0.00 |
| Net expense | 57,210.76 | 7,985.60 |
| Income | 60,000.00 | 20,000.00 |
| Pending absolute value | 432.10 | 0.00 |

The new optional tools do not change these golden totals. See [extended finance and integration notes](docs/EXTENDED_FINANCE.md).

See [the walkthrough](qa-independent/FINAL_DEMO.md) and [fixture mapping instructions](qa-independent/EVALUATOR_GUIDE.md). The golden classifications were reviewed, not a measure of automatic prediction accuracy.

## Architecture

![SmartSpend architecture](qa-independent/diagrams/01-architecture.svg)

- **Frontend:** React, TypeScript, Vite and CSS/Tailwind; PDF.js, Papa Parse and SheetJS perform browser-side extraction; Tesseract.js provides same-origin local OCR for supported scanned pages. See [OCR implementation, test evidence and limitations](docs/OCR_IMPLEMENTATION.md).
- **Backend:** Hono on Cloudflare Workers; validated HTTP APIs and SQLite-compatible Cloudflare D1 with 16 numbered migrations.
- **Identity:** Supabase Auth on the main deployment. Financial data resides in D1, scoped by a server-verified identity.
- **Financial model:** Immutable source evidence, checked integer minor units, explicit economic transaction types, versioned reports and audited changes.
- **Delivery:** GitHub main branch triggers native Cloudflare Workers Builds. The repository default is local/locked; the deployment guard preserves the dedicated production binding.

Read [architecture](docs/04_ARCHITECTURE.md), [financial rules](docs/03_FINANCIAL_RULES.md), [schema diagrams](qa-independent/diagrams/README.md) and the [API contract](qa-independent/openapi.current.json).

## Run locally

Prerequisites: Git, Node.js 24 recommended (tested with 24.22.1), npm. Installed Chrome is needed for browser regression tests. Use a fresh checkout rather than an existing financial workspace.

```powershell
git clone https://github.com/Aaditya-kumar-singh/SmartSpend.git
cd SmartSpend
npm ci --ignore-scripts
if (!(Test-Path .dev.vars)) { Copy-Item .dev.vars.example .dev.vars }
npm run db:migrate:local
npm run dev
```

Open http://127.0.0.1:5173/. The local application should report that its API and database are ready. Check the exit status of each command; stop and investigate a failure before continuing. Do not overwrite an existing environment file or database.

For a guided import, use the seven files in [samples/input](samples/input), in numerical order. The [expected outputs](samples/expected) and [evaluator guide](qa-independent/EVALUATOR_GUIDE.md) provide the account assignments, column mapping, balance checkpoints and reconciliation decisions. No paid API, Supabase credentials or bank login is required for local evaluation.

## Verification

| Suite | Latest verified result | Scope |
|---|---:|---|
| TypeScript | Pass | Current application source |
| Unit tests | 151/151 | 16 test files; current installed-tree run |
| Browser regression | 100/100 | Prior extended-finance isolated Chrome run; API/auth/rates intercepted; dedicated actual OCR tests documented separately |
| Database schema | 13/13 | Local Node SQLite, not remote D1 |
| Fixture integrity | 24/24 | Input hashes, expected ledger and totals |
| Hosted financial workflow | 462 requests / 4 of 4 golden checks | Earlier populated synthetic evaluator run |
| Hosted export / document checks | 6/6 and 9/9 | Earlier public evaluator browser acceptance |
| Cloudflare build | Successful for f541b58 | Native GitHub Workers Builds; live suggestion assets and OCR worker verified |

The earlier isolated seven-file workflow executed 650 API requests and passed 5/5 acceptance checks. Historical runs are not presented as fresh tests of every later revision. See [latest release verification](docs/43_SUBMISSION_RELEASE.md) for evidence and limitations.

```powershell
npm run typecheck
npm test -- --maxWorkers=1
npm run test:db
node qa-independent/verify-submission-pack.mjs
node scripts/test-supabase-auth.mjs
node qa-independent/verify-ui-refresh.mjs
```

For an independent local production build, run `npm run build`; the hosted project uses the native Cloudflare build pipeline instead. Run integration suites sequentially and use isolated test persistence. No test command should target private production records.

## Repository guide

| Path | Purpose |
|---|---|
| `src/` | React screens, authentication, parsers, UI and client workflows |
| `worker/` | Hono APIs, authorization and financial persistence |
| `shared/` | Contracts, exact money and normalization logic |
| `migrations/` | Database schema and integrity constraints |
| `tests/` | Unit and integration specifications |
| `samples/` | Synthetic statements and expected outputs |
| `qa-independent/` | Reproducible verification, API reference and evaluator walkthrough |
| `docs/` | Requirements, design, implementation, security and submission documentation |
| `scripts/` | Local verification, guarded release and packaging tools |

## Documentation

Start with [submission handoff](docs/SUBMIT_THIS.md), [submission release](docs/43_SUBMISSION_RELEASE.md), [requirements and assignment crosswalk](docs/33_ASSIGNMENT_STATUS.md), and [submission checklist](docs/21_SUBMISSION.md).

- **Engineering:** [architecture](docs/04_ARCHITECTURE.md), [data model](docs/05_DATA_MODEL.md), [ingestion](docs/06_INGESTION.md), [reconciliation](docs/07_RECONCILIATION.md), [categorization](docs/08_CATEGORIZATION_AI.md), [API](docs/09_API.md), [analytics](docs/10_ANALYTICS_EXPORT.md).
- **Experience:** [design system](docs/11_DESIGN_SYSTEM.md), [UI/UX](docs/12_UI_UX.md), [personalization](docs/38_PERSONALIZATION.md), [typography](docs/44_TYPOGRAPHY.md), [account management and remaining work](docs/45_ACCOUNT_MANAGEMENT_AND_REMAINING.md), [workbench](docs/40_WORKBENCH_VERIFICATION.md), [asset recovery](docs/41_ASSET_RECOVERY_AND_GOOEY_NAV.md), [profile](docs/42_ACCOUNT_PROFILE.md).
- **Operations:** [security](docs/13_SECURITY.md), [tests](docs/15_TESTING.md), [development](docs/17_DEVELOPMENT.md), [deployment](docs/18_DEPLOYMENT.md), [Cloudflare Builds](docs/35_CLOUDFLARE_BUILDS.md), [authenticated acceptance](docs/34_AUTHENTICATED_ACCEPTANCE.md).

The complete numbered specification and historical verification reports are preserved in [docs/](docs) and [qa-independent/](qa-independent). See [CHANGELOG.md](CHANGELOG.md) for changes and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for dependency notices, including the retained React Bits license.

## Limitations and responsible use

- This is an assignment demonstration, not a regulated or production-certified finance service. Use synthetic statements only.
- Text PDF extraction and configurable tabular layouts are supported; universal OCR and arbitrary bank format accuracy are not guaranteed. Source integrity is verified, but the server does not independently re-extract the document.
- Categorization and reconciliation require review. Unknown transactions remain pending; no fabricated confidence score or automatic financial mutation.
- Native ledger amounts stay in their original currencies. Optional consolidated reference reports use explicit exact-date manual or retrieved rates; missing rates suppress the converted total. They do not rewrite native ledger amounts.
- Full live authenticated import-to-export, real two-identity isolation and provider email delivery are still pending. The current browser suite uses mocked authentication. Cloudflare per-step build logs, maximum-load/security testing and formal accessibility certification are not independently accepted.
- Licensed React Bits Pro blocks and a published Unicorn Studio scene are not required or included. The active login uses the original local SVG artwork and ambient CSS.

The project is prepared for evaluator handoff at the documented synthetic scope. External submission has not yet been sent.
