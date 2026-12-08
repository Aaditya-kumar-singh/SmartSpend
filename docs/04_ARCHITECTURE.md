# 04: Architecture

**Current revision status (2026-12-07):** deployed main adds Supabase Auth with verified bearer-token admission and isolated D1 workspaces (16 migrations). Separate public evaluator uses a fixed synthetic workspace (13 migrations). Actual SPA uses custom hash navigation and custom DOM charts, not React Router/TanStack/Recharts. The original diagram and specification below describe the planning stage, not the deployed architecture. Current [source architecture](../qa-independent/architecture-draft.md) and [rendered diagrams](../qa-independent/diagrams/README.md) include Supabase and separate D1 bindings; eight SVGs passed Chrome rendering. See [32_SUPABASE_AUTH.md](32_SUPABASE_AUTH.md) and [33_ASSIGNMENT_STATUS.md](33_ASSIGNMENT_STATUS.md).
Original plan (not current dependencies): React/Vite TypeScript SPA with Tailwind, React Router and TanStack Table/Recharts; Hono/Zod Workers API, D1 SQL migrations, Wrangler and Cloudflare Vite plugin. PDF.js/SheetJS CE/Papa Parse browser Web Workers. Private D1 chunks. Pin verified versions. Single same-origin deployment.

~~~mermaid
flowchart TD
 UI[React SPA] --> W[Browser parser worker]
 W --> P[Parser registry]
 P --> UI
 UI --> API[Hono Worker API]
 API --> N[Server normalize and validate]
 N --> S[Staging]
 S --> DB[(D1 ledger and source chunks)]
 API --> DB
 API --> R[Review and reconciliation]
 R --> DB
 API --> A[Analytics and export]
 A --> DB
 R -. optional redacted suggestions .-> AI[AI adapter]
~~~

API owns access, validation and financial commands; browser worker extracts raw values/locators, never approves. Upload bounded original chunks, verify hashes and full digest before staging. Persist upload/session/generation state, resume on reopen. D1 batch atomic commands with transaction-time revision assertions; stale zero-row update must abort all writes. Explicit bounded approval batches, no implicit whole-file atomicity. Server does not independently re-extract. Authorized chunk retrieval; CPU/query/parameter limits in 22. API paths and /auth/callback are Worker-routed; static assets are asset-first. Hash navigation uses the root shell, and missing assets return 404.

Local loopback, remote verified auth, ISO date/timestamp TEXT, redacted logs.


## Current optional feature boundaries
Local OCR assets run only in the browser. Manual entry reuses source upload and mapping; browser-local planning data is scoped to the identity and is not in D1. Explicit FX lookup sends only currency pair/date ranges to Frankfurter; no financial data or credentials. The Setu sandbox operator script is not part of the hosted Worker. See [extended finance](EXTENDED_FINANCE.md).
