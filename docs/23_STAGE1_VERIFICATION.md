# Stage 1: executed verification

This is a historical stage report. The status and results below describe that stage, not the latest release. See the [current release](43_SUBMISSION_RELEASE.md) for newer evidence.

Status: local foundation passed; full assignment and remote deployment not complete.

## Evidence
- Node 24.22.1, npm 12.0.2; pinned project Wrangler 4.171.0, Vite 7.3.8, React 19.3.1, TypeScript 5.9.3, Hono 4.13.23, Tailwind 4.3.5.
- npm install --ignore-scripts succeeded and generated lockfile.
- npm run typecheck: exit 0.
- npm test: 3 suites, 22 tests passed; 500 fast-check cases in money roundtrip test.
- npm run test:db: 13 checks passed in Node SQLite, not remote D1.
- npm run db:migrate:local: 0001_core.sql, 35 commands successful. Repeat: no migrations to apply. Local D1 schema inspection succeeded (16 application tables plus internal tables).
- npm run build: frontend and Worker compiled. Client JS reported 224.02 kB, gzip 69.98 kB; Worker JS 59.90 kB.
- Actual local curl smoke on 127.0.0.1:5173: / 200 HTML; /api/v1/health/live 200 alive; /api/v1/health/ready 200 ready; /api/v1/missing 404 JSON. Initial PowerShell HTTP check failed; curl retry passed. Test server stopped afterward.
- npm audit --omit=dev: zero reported production advisories; not a security guarantee.
- Git initialized; files uncommitted. Local secrets/state/dependencies/backups ignored.

## Pending gates
No complete ingestion, parser adapters, real document fixtures, transaction mutations, category learning, reconciliation, dashboards, exports, auth or browser visual/E2E testing. Initial schema does not implement all planned tables. SQL checks structural completeness, not cryptographic file hash; upload API must verify digest. Actual D1 command-level rollback/races and remote CPU/quota checks remain pending.

Source delete authorization and revision assertions must be implemented before writes. No remote deploy, D1 creation, paid activation or changes to existing databases. Wrangler config uses local placeholder ID and remote access locked. No third-party paid APIs. Custom SKILLS/ACTIVE not found in workspace. Local setup uses official Cloudflare docs and registry metadata, not independent package source audit.
