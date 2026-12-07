# 35 — Native GitHub to Cloudflare Workers Builds
2026-12-07. Owner selected native Workers Builds rather than GitHub Actions. The intended target is the existing authenticated main Worker, not a new project or the separate public synthetic evaluator. No paid activation or local production rebuild. Current repo visibility checked through GitHub CLI: public (earlier reports of private visibility are historical). No visibility change requested or performed.

## Dashboard connection (confirmed by owner screenshot)
The owner screenshot confirms Aaditya-kumar-singh/SmartSpend is connected, production branch main, builds enabled (Disable builds off), root /, and the expected deploy command. The build command is clipped in the screenshot; full command, build variables, preview setting and token permissions still need verification. The deployments screenshot shows prior manual version 4147efa9. First cloud build has not yet been confirmed; this documentation commit triggers the initial push-based test.
Open https://dash.cloudflare.com/ → Workers & Pages → smartspend-qa-261206 → Settings → Builds → Connect. Authorize the Cloudflare GitHub App for only Aaditya-kumar-singh/SmartSpend. Select that repository, production branch main, root directory /. Do not create another Worker. Disable Preview builds; avoid sharing production D1 with previews. Existing Wrangler OAuth returned HTTP403 for Builds configuration, and the required GitHub installation approval/build token cannot be assumed. Repository connection now confirmed by screenshot; first cloud build remains unverified.

| Setting | Value |
|---|---|
| Repository | Aaditya-kumar-singh/SmartSpend |
| Production branch | main |
| Root directory | / |
| Build command | npm ci --ignore-scripts --no-audit --no-fund && node scripts/cloudflare-production.mjs build |
| Deploy command | node scripts/cloudflare-production.mjs deploy |
| Preview builds | Disabled |
| Build variable NODE_VERSION | 24.22.1 |
| Build variable SKIP_DEPENDENCY_INSTALL | 1 |
| Build variable WRANGLER_SEND_METRICS | false |

Use the Cloudflare-managed build token for the existing account/Worker; do not paste a token in Git or chat. It must be permitted to read existing Worker deployment/version details and deploy to the intended account; use minimum necessary scope. No migration write is performed in CI.

## Safeguards
- Root Wrangler name matches existing Worker to satisfy native Builds; default config stays locked with zero placeholder D1, workers.dev and preview URLs false. Local default remains explicit local mode only.
- Build runner requires genuine native CI indicators, Linux, main and exact Git SHA. It runs unit suite, SQLite schema suite, simulated Supabase isolation suite and typecheck/Vite production build. Dependency lifecycle scripts are disabled. A failed command prevents deployment.
- Deploy runner requires one Vite generated prebuilt config and verifies locked placeholder input, API routing and static asset layout. It checks current active Worker version is single at100% and verifies exact existing production D1 binding; obtains only public Supabase config from the existing readiness401 bootstrap. Generates an explicit production config inside ignored dist with same D1, same Supabase project/origin, supabase mode and preview URLs disabled. Does not log provider credentials.
- The migration tree is pinned to the reviewed 15-migration state. Any changed migration or dirty migration path stops CI; schema changes require separate explicit review and apply before adjusting gate. No automatic DB migration or rollback.
- Checks active deployment did not change during preflight, then uploads with pinned Wrangler using prebuilt assets; checks binding and anonymous readiness after deployment. If verification fails, investigate via dashboard; no automatic rollback. First full cloud build and successful signed-in regression remain acceptance gates.

## Evidence and current limits
Read-only verification: GitHub main matches previous local HEAD, actual visibility public; main Worker4147efa9-2fa5-4720-a246-678831d1a244 bound to intended D1 f7ff2da9-c870-4ef7-aba9-403d00103014. Builds API403 under existing CLI auth; no Cloudflare connector discovered. Local lightweight node scripts/cloudflare-production.mjs check validates config and migration snapshot plus seven rejection cases; no local Vite rebuild. On connection, inspect Cloudflare build logs for npm ci exit, all tests, typecheck/build, deploy and post-check; verify live version maps to repository commit and main HTML/auth readiness. Do not mark clean cloud build passed before logs show success. Existing separate evaluator remains unchanged. Free allowance subject to account quotas; no paid resources created.

Official references: https://developers.cloudflare.com/workers/ci-cd/builds/ ; https://developers.cloudflare.com/workers/ci-cd/builds/configuration/ ; https://developers.cloudflare.com/workers/ci-cd/builds/build-image/ ; https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/ .
