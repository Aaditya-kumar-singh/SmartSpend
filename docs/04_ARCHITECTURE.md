# 04 — Architecture
React/Vite TypeScript SPA + Tailwind, React Router, TanStack Table/Recharts; Hono/Zod Workers API, D1 SQL migrations, Wrangler and Cloudflare Vite plugin. PDF.js/SheetJS CE/Papa Parse browser Web Workers. Private D1 chunks. Pin verified versions. Single same-origin deployment.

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

API owns access, validation and financial commands; browser worker extracts raw values/locators, never approves. Upload bounded original chunks, verify hashes and full digest before staging. Persist upload/session/generation state, resume on reopen. D1 batch atomic commands with transaction-time revision assertions; stale zero-row update must abort all writes. Explicit bounded approval batches, no implicit whole-file atomicity. Server does not independently re-extract. Authorized chunk retrieval; CPU/query/parameter limits in 22. API paths always Worker-routed, SPA fallback elsewhere. Local loopback, remote verified auth, ISO date/timestamp TEXT, redacted logs.
