# 35: Native GitHub to Cloudflare Workers Builds
2026-12-07. Owner selected native Workers Builds rather than GitHub Actions. The intended target is the existing authenticated main Worker, not a new project or the separate public synthetic evaluator. No paid activation or local production rebuild. Current repo visibility checked through GitHub CLI: public (earlier reports of private visibility are historical). No visibility change requested or performed.

## Dashboard connection (confirmed by owner screenshot)
The owner screenshot confirms Aaditya-kumar-singh/SmartSpend is connected, production branch main, builds enabled (Disable builds off), root /, and the expected deploy command. The build command is clipped in the screenshot; full command, build variables, preview setting and token permissions still need verification. The deployments screenshot shows prior manual version 4147efa9. First push-based cloud build is now confirmed: GitHub check success for 57038790bdef4d1bb9c456e75a752815ae4e7a9b; active Worker a83a50b8-ff61-4f3f-ad10-b1aa6b2a8550.
Open https://dash.cloudflare.com/ → Workers & Pages → smartspend-qa-261206 → Settings → Builds → Connect. Authorize the Cloudflare GitHub App for only Aaditya-kumar-singh/SmartSpend. Select that repository, production branch main, root directory /. Do not create another Worker. Disable Preview builds; avoid sharing production D1 with previews. Existing Wrangler OAuth returned HTTP403 for Builds configuration, and the required GitHub installation approval/build token cannot be assumed. Repository connection and first cloud build now verified; no need to reconnect. Individual build logs and all settings are not independently inspected.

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
- Checks active deployment did not change during preflight, then uploads with pinned Wrangler using prebuilt assets; checks binding and anonymous readiness after deployment. If verification fails, investigate via dashboard; no automatic rollback. First cloud build check and new deployment verified; detailed individual gate logs and successful signed-in regression remain additional acceptance checks.

## Evidence and current limits

Latest application revision 9a0284a: native GitHub Workers Builds check completed/success. Public smoke confirmed main HTML 200, favicon 200, anonymous readiness 401, obsolete PDF asset 404, and separate evaluator HTML/readiness 200. No per-step cloud log claim. The earlier initial-build details below are historical. See [43_SUBMISSION_RELEASE.md](43_SUBMISSION_RELEASE.md).
Read-only verification: GitHub reports completed/success for Workers Builds on commit57038790bdef4d1bb9c456e75a752815ae4e7a9b (2026-12-07 08:43:19 UTC). Active Worker a83a50b8-ff61-4f3f-ad10-b1aa6b2a8550 was created at08:43:13 UTC and uses intended D1 f7ff2da9-c870-4ef7-aba9-403d00103014. Main HTML200 and anonymous readiness401/AUTH_REQUIRED, expected Supabase project; evaluator readiness200/demo and 15/15 fresh financial checks (29 GETs).

Public repo visibility verified without credentials. Builds API403 under existing CLI auth, so per-step installer exit, test counts and full build logs remain uninspected. Local lightweight guard checks passed previously; no local Vite rebuild. The successful GitHub check and active deployment establish the initial cloud delivery at this scope, not independently inspected individual test results. Free allowance subject to account quotas; no paid resources created.

Official references: https://developers.cloudflare.com/workers/ci-cd/builds/ ; https://developers.cloudflare.com/workers/ci-cd/builds/configuration/ ; https://developers.cloudflare.com/workers/ci-cd/builds/build-image/ ; https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/ .
