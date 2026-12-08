# Changelog

## 2026-12-08 — Guided statement review and final handoff
Added guided mapping validation, labeled balance/order suggestions, discrepancy diagnostics, explicit bulk approval, contextual help/loading, discard confirmation and accessible suggestion highlights. Updated evaluator documentation and optional API diagnostics schema. Latest build and fresh regression results: [current release](docs/43_SUBMISSION_RELEASE.md). Earlier dated results remain historical.

## 2026-12-08 — Extended finance and submission alignment
Added historical reference-rate retrieval and consolidated FX reports, auditable manual-entry staging, browser-local monthly budgets and savings goals. Incorporated the separately committed bounded English OCR and local synthetic Setu sandbox connector. Updated the evaluator documents, schema inventory, dependency notices and source distribution checks. Real provider connectivity and real two-user acceptance remain unverified.

## 2026-12-08 — Account archival, restoration and pagination
Added reversible account lifecycle with required audit reason and revision checking, preserved historical financial records, and blocked new mappings with an additive database trigger. Stable-ID cursor loading covers accounts beyond 200 records with bounded validation and complete selectors. 97 isolated browser checks, 117 units, 13 base schema checks, 12 mocked auth groups, 52 runtime API operations and 63 success response schemas passed. Production migration 0016 applied; frontend/Worker deployment verified separately. Actual two-user acceptance deferred.

## 2026-12-08 — Safe account metadata editing
Added account name/institution edit with required reason, expected revision, workspace-scoped authorization, atomic audit and report snapshot invalidation. Financial identity and linked records remain immutable. Updated runtime-reviewed API contract (52 operations, 63 observed success statuses). TypeScript, 117 units, 13 schema checks, 10 mocked auth groups and 96 browser checks passed after fixing an unrelated animation assertion's timing. Archival requires separately reviewed schema deployment.

## 2026-12-08 — Direct account management
Added direct account creation, list search and type/currency filtering, masked identifier, ownership validation, explicit loading/retry/empty states and a reusable account dialog for document mapping. Same-ID retry preserves backend idempotency. 95/95 isolated browser checks, 117 units, 13 SQLite schema checks, nine mocked auth/isolation groups and 15/15 hosted read-only checks on retry. The schema and API are unchanged. Account metadata editing/archival and pagination remain separately scoped.

## 2026-12-08 — Hamburger navigation preference
Added a third navigation style in Workspace Settings: a collapsible left-side modal drawer with all ten routes, active-route highlighting, keyboard focus and Escape/backdrop dismissal. Selection is persisted in existing browser-local preferences and applies immediately on desktop and mobile. Dock remains default; icon rail is unchanged. TypeScript, 117 unit tests and 94 isolated Chrome checks passed. No dependencies or backend changes.

## 2026-12-08 — macOS-style workspace dock
Replaced default sidebar navigation with an original, theme-aware frosted-glass dock for all ten routes, with proximity magnification, active indicators, keyboard tooltips, mobile touch layout and reduced-motion fallback. Existing account menu and optional icon rail remain. TypeScript, 117/117 unit tests and 93/93 isolated Chrome checks passed. No new dependencies or backend changes. See docs/45_WORKSPACE_DOCK.md.

## 2026-12-08 — Global typography
Added six font-family presets, four text scales and four weight profiles, a live preview and typography-only reset in Workspace Settings. Interface typography uses shared CSS tokens and validated browser-local preferences; existing default hierarchy, responsive layout, cross-tab sync and auth entry are retained. TypeScript, 117 unit tests and 92 isolated Chrome checks passed. No new dependencies or remote fonts.

## 2026-12-07/08 — Submission documentation
Rewrote README as an evaluator-first product and engineering guide; aligned current requirements, design, security, deployment, acceptance and handoff documentation with application revision 9a0284a. Verified 117 unit, 13 schema, 24 fixture checks and prior 91 isolated browser checks; successful native cloud build and live HTTP smoke. Historical reports preserved. No feature, database or dependency changes.

## 2026-12-07 — Browser branding and Settings icon
Added a self-hosted SVG favicon based on the SmartSpend brand mark, consistent gear icons in the sidebar and account menu, and site-first browser titles for workspace and authentication routes. Typecheck, 117 unit tests and 91 isolated browser checks passed.

## 2026-12-07 — Account menu
Added a hover/click account dropdown at the end of the top navigation with account identity, My profile, Settings and direct local sign-out. Keyboard and mobile interaction, outside dismissal, theme tokens and reduced-motion support retained. Shared identity-checked sign-out helper with the Profile page. Supabase clears the local session even if remote token revocation fails; browser fixtures verify both outcomes. Typecheck, 117 unit tests and 90 isolated browser checks passed.

## 2026-12-07 — Account profile
Added a dedicated Profile route under Manage and a top-bar initials avatar. Authenticated account details are retrieved from Supabase, display names save to user metadata, password recovery targets the verified account email with cooldown, and confirmed local sign-out ends this browser session. Local/demo/Access modes have honest account-access panels. No financial schema changes or additional dependencies. Typecheck, 117 unit tests and 89 isolated browser checks passed.

## 2026-12-07 — Default ambient background
Added an original Aurora Blur-inspired, theme-aware CSS background with cursor-responsive light inspired by Gradient Blob. Stronger decorative login lighting and restrained workspace gradients are enabled by default. Reuses existing pointer listener, respects reduced motion, and adds no dependencies or external assets. The Pro source was not installed because the license is unavailable. Typecheck, 117/117 unit tests and 86/86 isolated browser checks passed.

## 2026-12-07 — Sidebar fluid navigation
Moved the GooeyNav-style interaction from the duplicate horizontal shortcut strip to the nine existing sidebar links. A single decorative SVG layer uses 15 bounded gooey particles and a theme-colored active pill; real links, section headings, icons, keyboard focus, rail and mobile menu remain unchanged. Reduced-motion mode uses a static active highlight. The original registry source is retained for reference but no longer rendered in the workspace. Typecheck, 117/117 unit tests and 85/85 browser checks passed.

## 2026-12-07 — Deployment recovery and GooeyNav
Added the official React Bits JS-CSS GooeyNav as primary-workflow shortcuts with controlled hash routing, theme colors and reduced-motion fallback. No new dependencies; license notice included. Fixed stale lazy module and parser-worker recovery, retained verified originals, disabled further imports until explicit reload, and replaced missing-asset SPA fallback with 404 while preserving the OAuth callback. Native Cloudflare deploy now checks shell/cache, callback and asset status/MIME. Typecheck, 117/117 unit and 85/85 isolated browser checks passed.

## 2026-12-07 — Verification workbench and evidence safety
Added the document pipeline, split mapping workbench, mobile ledger cards, evidence/correction/audit drawer, review triage, reconciliation comparison and rule preview. Corrected stale transaction and candidate responses, source locator parsing, preference reset and report-filter session privacy. Evidence uses the existing bounded raw-source endpoint; correction requests retain server revision/financial guards. Typecheck, 110/110 unit tests and 82/82 isolated Chrome checks passed, including two mocked correction responses.

No new dependencies, migrations or production financial writes. See docs/40_WORKBENCH_VERIFICATION.md.

## 2026-12-07 — Cursor-responsive experience
Extended login depth and parallax across the complete authentication viewport. Added pointer-position highlights to workspace panels, metrics, charts, buttons, navigation, filters, forms, settings and document rows. One shared frame-scheduled listener, no continuous animation loop or new dependencies; touch and reduced-motion fallbacks retained. Typecheck, 110/110 unit tests and 73/73 isolated Chrome checks passed. See docs/39_INTERACTION_ROADMAP.md.

## 2026-12-07 — Functional workspace interactions
Added keyboard-searchable quick navigation, chart detail selection and monthly filter drill-down, collapsible advanced report filters, removable filter chips, unapplied-change feedback, PDF page jump and bounded visual zoom. Typecheck, 110/110 unit tests and 72/72 isolated Chrome checks passed; zero page errors, unexpected API routes or writes. No new dependencies or backend changes. See docs/39_INTERACTION_ROADMAP.md.

## 2026-12-07 — Interactive depth and tactile UI
Added original pointer-responsive CSS 3D login layers, orbit and lighting, hover shine/press feedback, busy spinner, subtle navigation/card feedback and working document drop zone. Preserved five palettes, explicit reduced-motion preferences and short-height login fit. Typecheck, 110/110 units and 68/68 isolated Chrome checks passed. No dependencies or financial writes. See docs/39_INTERACTION_ROADMAP.md.

## 2026-12-07 — Personalization and theme gallery
Five original palettes with explicit light/dark/system modes, live previews, desktop density and sidebar layout, reduced motion, reporting currency and startup route. Browser-local validated preferences survive reloads and synchronize across tabs; reset preserves unrelated storage. Typecheck, 110/110 unit tests and 65/65 isolated Chrome checks passed. Ten palette/mode combinations passed six text-contrast token pairs each. No backend or financial changes, new dependencies or migrations. See docs/38_PERSONALIZATION.md.

## 2026-12-07 — UI/UX refresh
Redesigned login/signup/recovery with an original static isometric SVG illustration, grouped navigation, a consistent action hierarchy, consolidated report metrics, clearer income/expense chart labels, and shared responsive light/dark form and table styles. Typecheck, 110/110 units and 34/34 isolated Chrome checks passed; zero page errors, unexpected API routes or financial writes. Provider login and live financial acceptance remain separate. No new packages or migrations. See docs/37_UI_REFRESH.md.

## 2026-12-07 — Spending insights, monthly reports and historical FX
Implemented read-only weekly/monthly purchase pattern suggestions, explainable unusual purchases, dedicated monthly summary CSV, and manual historical FX preview/export using exact BigInt arithmetic and per-transaction half-even rounding. No new dependencies, migrations or paid services. Typecheck, 110/110 unit tests, 13/13 schema checks, 9/9 mocked-provider auth groups and live auth preflight passed.

Browser integration checks added; Playwright refused to start because two test URLs were reported already in use. Hosted acceptance remains open. See docs/36_BONUS_ACCEPTANCE.md.

## 2026-12-07 — Assignment readiness after first cloud build
Rechecked all nine pages of the original rubric. First Workers Builds check completed successfully for5703879; active Workera83a50b8 retains same D1 and Supabase project. Anonymous main readiness401, evaluator200/demo, fresh financial15/15 via29 read-only GETs. Public GitHub access verified without credentials; actual evaluator handoff pending, no invite required. Synchronized requirements, acceptance and submission documents, distinguishing mandatory delivery from optional authentication and bonus features. Detailed build logs not accessible; no new individual cloud test counts claimed.

No local rebuild or financial writes.

## 2026-12-07 — Native Cloudflare Builds preparation
Owner selected GitHub → Workers Builds. Existing Worker name aligned in locked root config, Node version pinned, native CI gates run tests/typecheck/build and explicit guarded same-D1/Supabase deployment. Migration changes require separate review. Lightweight guard checks passed; Builds API403, dashboard GitHub authorization and first cloud build pending. Current GitHub public visibility verified; no change. No local rebuild or live deployment. See docs/35_CLOUDFLARE_BUILDS.md.

## 2026-12-07 — Authenticated acceptance preparation and current contract/diagrams
Live auth entry6/6 repeated; preflight verified Google/email enabled and anonymous readiness401. Created safe two-disposable-account synthetic workflow runner and local secure prompt wrapper; real credentials/session test not executed. Regenerated OpenAPI with Supabase security and mode-specific responses,140 isolated financial requests,116 mocked-provider auth schema checks,62/62 observed success statuses,51 operations and zero schema gaps. Introspected all15 migrations (31 tables,45 FKs,72 triggers, integrity ok), updated architecture and rendered all eight SVGs with viewport checks.

No production changes. See docs/34_AUTHENTICATED_ACCEPTANCE.md. Latest clean setup/archive still pending.

## 2026-12-07 — Assignment status synchronization
Reviewed all nine assignment pages and latest project/hosted evidence. Added docs/33_ASSIGNMENT_STATUS.md as canonical R01–R17 trace, required edge cases, deliverables, optional bonuses, current Supabase/evaluator separation, honest scope/limitations and remaining priorities. Synchronized requirements, submission checklist, evaluator guide, readiness and evidence matrix, architecture/schema/API revision labels, README and deployment handoff.

Previous hosted retest30/30; latest recorded97/97 units and3/3 initialized identity workspaces. No new runtime tests or feature changes; generated API/diagrams and ZIP remain pending regeneration. Historical reports preserved.
## 2026-12-05 — Planning baseline
Created 21 numbered research/specification/engineering Markdown documents, README, AGENTS and this changelog. No application code, dependencies, migrations, fixture files, integrations or runtime tests yet. LocalMCP initial write failed internally; connection recovered and documentation written in smaller batches. Separate expanded downloadable planning pack also prepared. No claim of application completion.

## Cloudflare Free architecture revision
All 25 Markdown documents revised for React/Vite, Hono Workers, D1, browser extraction and Wrangler. Original financial and UI requirements retained. No code, dependencies, migrations, cloud resources or runtime tests created in this documentation revision.

## Stage 1 — Local foundation
Created pinned React/Vite/Hono/Wrangler TypeScript project, exact minor-unit money utilities, validated candidate contract, local-only API health routes, minimal setup screen, initial D1 schema and tests. Installed dependencies with lifecycle scripts disabled. 22 Vitest tests including 500 property cases, 13 Node SQLite schema checks, local migration/replay, typecheck/build and curl smoke passed. Production dependency audit reported zero advisories at check time.

No cloud writes, real statements or deployments. Remaining ingestion, reconciliation, auth, D1 transaction guards and remote CPU/quota benchmarks pending.

## Stage 2 — Raw document ingestion
Added browser CSV/XLS/XLSX/PDF parsers, header suggestions, resumable D1 chunk uploads with verified SHA-256, immutable source protection, raw staging/preview, source retrieval and functional import UI. Local migrations 0002/0003 applied. 33 unit tests, 13 initial-schema checks, browser four-format flow and separate local D1 upload-integrity integration test passed. Initial browser test interrupted by navigation; dependency prebundling adjustment and retry passed.

No approved ledger transactions created. At that stage mapping confirmation, normalization, balance validation, profile persistence, full fixture coverage and remote CPU/quota validation remained pending.

## Stage 3 — Financial normalization and controlled ledger
Added versioned per-document confirmed mappings, account creation/selection, exact source amount/date normalization, metadata/invalid dispositions, opening/closing and running balance checks, single-row economic type approval with atomic source and audit links, conservative cross-document overlap guard and basic approved ledger. Applied migration 0004 locally. 49 unit tests, 13 original schema checks, 4 browser/API scenarios and production build passed.

Tests isolated by D1 persistence path and port 5174. At that stage reusable cross-document profiles, row corrections, reversal links, reconciliation and remote resource validation remained pending.

## Stage 4 — Reconciliation and linked financial adjustments
Implemented manual duplicate/distinct decisions with retained source evidence, pair links for owned transfers/card repayments/refunds/gateway payouts, linked income/expense reversals, explicit reference-based gateway batch verification, reversible decision history and exact per-currency totals. Local migrations 0005–0007 applied. Previous LocalMCP outage recovered. 49 unit tests and 13 original SQLite checks passed; full 8-scenario browser/API regression and production build passed; a ninth targeted pending-reversal status regression passed after migration 0007.

See 26. No paid activation or remote cloud writes.

## Stage 5 — Deterministic categorization
Added migration 0008, default/custom categories, merchant phrase recognition, scoped exact/contains rules and alias-only rules, category archive/rule disable, explainable previews, manual and reviewed bulk updates, independent metadata revisions and atomic audit/idempotency. 68 unit tests, 13 original schema checks, production build and full 10-scenario Playwright regression passed. Initial build caught an implicit-any test array; fixed and rebuilt.

No paid services, AI calls or remote writes. At Stage 5 linked refund/reversal category allocation and full analytics/export remained pending.

## Stage 6 — Reporting and workspace UI (verification in progress)
Added migration 0009, shared scoped metrics and allocation views, gateway fees included in gross, unallocated cash outflow, version-checked tracker and CSV/XLSX exports, nine-screen responsive shell. Fixed independent QA Unicode formula escaping, Uber ambiguity and linked-refund preview inheritance. 87 unit tests, 13 core database checks, 16/16 golden reporting/export checks on 219 directly seeded records, 36/36 categorization cases plus 13/13 workflows and 5/5 allocation checks passed.

Browser API assertions reached Chrome navigation then timed out; browser downloads/visual/full regression and production build exit still unconfirmed. See 28. No remote writes or paid activation.

## Stage 6B — Review, corrections and readiness
Added migration 0010, readiness checks for required schema and workspace, atomic audited source/transaction corrections, dedicated review queue, tracker editor/audit and effective-description export, plus a PDF extraction timeout safeguard. Copied 17 verified sample files into submission directories. Isolated API correction/readiness checks 16/16 exit 0; seven-file golden workflow printed 5/5 checks, 650 requests and exact totals after migration 0010, but runner timed out after output. Wrangler reported all 10 migration commands successful; runner timed out after status. Typecheck/build and browser regression still open.

No remote writes or paid activation.

## Stage 7A — Authentication and workspace isolation
Added worker/auth.ts, migration 0011 and request-scoped identity for all 47 financial handlers. Verified signed Access RS256 app tokens, issuer/AUD/time/email allowlist, exact origin mutation protection, independent default categories, cap of two remote evaluator workspaces and identity-scoped audit. Frontend reports authenticated workspace only after readiness and includes sign-out. 21/21 isolated auth checks, 17/17 review/readiness checks, 87/87 unit tests and full 650-request seven-file golden import passed with clean exits. Wrangler reported 0011 applied (4 commands); runner timed out afterward. Typecheck timed out; full browser/build and live Access acceptance remain open. Checked-in remote mode remains locked; no cloud resources or paid services were activated in Stage 7A.

See 30.

## 2026-12-07 — Assignment example alignment
Exact AMAZON PAY confirmed-purchase narration suggests Shopping only with review; generic payment intermediaries abstain. Evidence labels and documented confidence policy. All six assignment examples/four layouts verified,91 unit tests,36 category cases,13 workflow checks,51 API operations, hosted29 read requests15/15 and downloads6/6. Both Workers deployed successfully, existing data unchanged. Full assignment reviewed; Git, rendered diagrams and refreshed archive remain.

## 2026-12-06 — Submission candidate documentation
Current OpenAPI covers 51 implemented operations / 46 paths; 140 actual local API requests, 62/62 documented success statuses, 51 locked and six origin checks, no observed schema or structural gaps. Updated schema diagrams for 13 migrations, evaluator guide, checklist and source-only submission candidate. Clean install, full standards validation, private production acceptance and original rubric comparison remain pending.

## 2026-12-06 — Unicode search and recovery verification
Unicode17 simple case-insensitive literal substring searches for narration and merchant, no new packages or migration. 21/21 dedicated search,41/41 currency,14/14 analytics,6/6 hosted browser exports. Both demo Workers deployed successfully. Actual synthetic D1 backup restored locally,7/7 including original hashes, schema and financial totals. Remote restore and resource retest pending. See qa-independent/audit-reports/unicode-recovery-2026-12-06.md.

## 2026-12-06 — Source validation and raw evidence budgets
Added locator shape/range guards, duplicate batch rejection, atomic raw row/byte counters and quotas in migration 0013, usage API/UI and finalize verification. 14/14 source checks, 650-request full import 5/5, discard/browser 21/21, typecheck/build pass. Deployed a31dda14-0306-47ee-af69-43e3298f2da7; hosted 17-request synthetic upload/replay/discard confirmed restored usage. Actual hosted full financial workflow and resource metrics pending.

## 2026-12-06 — Document lifecycle and reconciliation pagination
Added atomic uncommitted discard migration 0012, unsupported-layout/manual mapping safeguards, conservative header aliases and Excel/CSV boundary fixes. Corrected remaining allocation for confirmed reversals and added exact UI guards. Bounded document and transaction audit cursor pagination with navigation and preserved edits. Local parser 28/28, discard 11/11, preview/discard browser 10/10, reconciliation 15/15, pagination/review 14/14 and browser 3/3. TypeScript/build passed. Applied migration 0012 to dedicated public demo database, deployed ab9203fb-45ad-498e-9113-3eba6c55774c; no-login readiness HTTP200. Hosted mutation/resource gates pending.

## 2026-12-06 — Locked Cloudflare QA staging deployment
Full TypeScript and clean Worker/client production builds passed. Scoped Tailwind source scanning to application files to avoid excessive build work. Created dedicated APAC D1 smartspend-qa-261206-db, applied all 11 migrations, deployed separate locked Worker smartspend-qa-261206. Live HTML/JS/CSS return 200, unauthenticated API checks 403, remote DB has zero documents and transactions. Cloudflare Free confirmed; no paid activation. Actual Access configuration, signed-in workflow, browser verification and performance gates remain. See qa-independent/STAGING_DEPLOYMENT.md.
