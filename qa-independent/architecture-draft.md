# SmartSpend: current architecture draft (independent QA)

Source snapshot: 2026-12-07. React/Vite/TypeScript + Tailwind, hash navigation, Hono API, Zod validation, D1 and Wrangler. Main uses Supabase Auth (identity only) and dedicated D1 with 15 migrations. Separate public synthetic evaluator uses 13 migrations and fixed local-demo scope. Cloudflare Access remains optional source mode. No React Router, TanStack Table or Recharts dependency. Charts are custom DOM. Source deployment defaults locked. See rendered diagrams in diagrams/.

```mermaid
flowchart TD
 subgraph Browser["Browser — user-controlled input"]
  UI["React workspace and hash navigation"]
  AuthUI["Supabase Auth SDK — PKCE, email/password or Google"]
  AuthUI --> UI
  Files["PDF / CSV / XLS / XLSX"]
  Extract["Parser registry and import client"]
  Tab["Tabular worker — Papa Parse / SheetJS"]
  PDF["PDF.js document API and PDF worker"]
  Preview["Raw preview, mapping and explicit approval"]
  Reports["Tracker and reports"]
  Export["Export worker — CSV / XLSX"]
  Download["Local download"]
  Files --> Extract
  Extract --> Tab
  Extract --> PDF
  Tab --> Preview
  PDF --> Preview
  UI --> Preview
  UI --> Reports
  Reports --> Export --> Download
 end
 subgraph Worker["Same-origin Worker API — trusted command boundary"]
  Route["/api/v1 — Hono router"]
  Gate["Mode, origin, JWT, workspace scope"]
  Docs["Documents: chunks, hash, staging"]
  Ledger["Ledger: normalization and approval"]
  Recon["Reconciliation: overlap, pair, reversal, gateway"]
  Class["Classification: deterministic suggestions and rules"]
  Review["Review and audited corrections"]
  Analytics["Analytics: scoped reports and versioned pages"]
  Health["Health and schema readiness"]
  Route --> Gate
  Gate --> Docs
  Gate --> Ledger
  Gate --> Recon
  Gate --> Class
  Gate --> Review
  Gate --> Analytics
  Gate --> Health
 end
 subgraph Storage["D1 — private workspace-scoped data"]
  DB[("Original chunks, raw evidence, canonical ledger, commands, audit")]
  Views["ledger_metric_rows / reporting_allocations"]
  DB --> Views
 end
 Preview -->|"bounded uploads and commands"| Route
 Reports -->|"filters and expected ledger version"| Route
 UI -->|"readiness and navigation data"| Route
 Docs --> DB
 Ledger --> DB
 Recon --> DB
 Class --> DB
 Review --> DB
 Health --> DB
 Analytics --> Views
 Analytics --> DB
 Analytics -->|"versioned JSON pages"| Reports
 Supabase["Supabase Auth — verifies user via /auth/v1/user"]
 Google["Google OAuth provider"] --> Supabase
 AuthUI <-->|"PKCE / email and access token"| Supabase
 Gate -->|"verify bearer token"| Supabase
 Access["Optional Cloudflare Access JWT and JWKS"] -.-> Gate
```

## Deployment boundary

```mermaid
flowchart LR
 Local["Local loopback HTTP"] --> Mode{"APP_MODE"}
 Hosted["Configured HTTPS origin"] --> Mode
 Mode -->|"local and loopback"| Demo["local-demo workspace"]
 Mode -->|"demo and exact HTTPS origin"| Demo
 Mode -->|"supabase and exact origin"| SB["Verify bearer with configured Supabase Auth"]
 SB -->|"confirmed nonanonymous identity"| Scope
 SB -->|"invalid or provider unavailable"| Reject
 Mode -->|"access and exact origin"| JWT["Verify signed Access assertion"]
 JWT -->|"valid + authorized"| Scope["Provision / resolve identity workspace"]
 JWT -->|"invalid"| Reject["Reject request"]
 Mode -->|"locked or invalid origin"| Reject
 Demo --> DemoAPI["Scoped API — local or public instance"]
 Scope --> API["Scoped API — authenticated instance"]
 API --> D1[("Main dedicated D1 — 15 migrations")]
 DemoAPI --> DemoD1[("Local or separate public evaluator D1")]
 Assets["Static SPA assets"] -. "Same-origin API requests" .-> Mode
```

Checked-in Wrangler config sets APP_MODE=locked, workers_dev=false, preview_urls=false, D1 placeholder identifier and remote=false. Static assets use SPA fallback with /api/* Worker-first. Local Vite binds 127.0.0.1, strict port and remoteBindings=false. Public evaluator is live without login and synthetic-only. Main uses Supabase verified bearer identity, derived workspace key and ten-workspace cap with aggregate logical budgets. Its D1 binding is separate. Private Access mode is optional; current main full signed-in financial acceptance remains pending.

No paid services or AI/FX/IFSC features required for core. External AI, OCR and FX remain deferred, not runtime nodes.

## Financial lifecycle

```mermaid
flowchart LR
 Upload["Reserve and upload original"] --> Hash["Finalize SHA-256 and signature"]
 Hash --> Raw["Stage extracted source rows"]
 Raw --> Map["Confirm account and mapping"]
 Map --> Norm["Normalize and check balances"]
 Norm --> Review{"Explicit user decision"}
 Review -->|"eligible"| Approve["Trigger-backed approval"]
 Review -->|"overlap or reversal"| Recon["Review evidence and resolve"]
 Review -->|"invalid or ambiguous"| Pending["Remain unapproved / review correction"]
 Pending --> Review
 Recon --> Ledger[("Canonical ledger + source links + audit")]
 Approve --> Ledger
 Ledger --> Category["Reviewed classification"]
 Category --> Views["Allocation-aware reporting views"]
 Ledger --> Views
 Views --> Export["Version-checked report and client export"]
```

Browser extraction is untrusted and is not independently repeated by the server. Exact minor-unit integer economics, scoped composite FKs, atomic command triggers, revisions, and route-specific idempotency protect committed data. The source evidence, classification metadata, correction and reconciliation commands remain distinct; ledger visibility requires approved canonical records.

No whole-file atomic approval is promised. Source corrections can approve eligible rows only subject to server guards, and existing ledger edits are audited. The independent physical ER draft covers all 31 actual tables and 45 declared FK groups. Review queue is a query over existing rows, not a review_items table. Reporting views are not materialized ledger tables.

## Evidence crosswalk

| Component | Source |
|---|---|
| App navigation, readiness | src/main.tsx |
| Original bytes, resume, extraction | src/import-client.ts, src/parsers/index.ts, tabular.worker.ts, pdf.ts |
| Browser report/export | src/report-screen.tsx, src/export.worker.ts, shared/export.ts |
| Router and access | worker/index.ts, worker/auth.ts, worker/supabase-auth.ts; src/auth-client.ts and src/auth-screen.tsx |
| Financial handlers | worker/documents.ts, ledger.ts, reconciliation.ts, classification.ts, review.ts, analytics.ts |
| Exact values and validation | shared/money.ts, contracts.ts, ingestion.ts, normalization.ts |
| Storage and trigger behavior | migrations/0001–0015, generated schema-source-inventory.json |
| Local/remote configuration | wrangler.jsonc, vite.config.ts, package.json |

## Verification boundary

Source review plus all 15 migrations applied in-memory: 31 tables, 45 FKs, 2 views, 15 named indexes, 72 triggers; integrity ok and zero FK violations. Eight source-derived SVG diagrams rendered in Chrome and passed viewport text-bound checks; Mermaid source itself not externally rendered. See STAGING_DEPLOYMENT.md for separately scoped hosted tests.
