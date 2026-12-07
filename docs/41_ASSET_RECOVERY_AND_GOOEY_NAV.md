# 41 — Asset recovery and GooeyNav (2026-12-07)

## Incident and recovery
Live screenshot showed a verified 147.1 KiB original but failed import of /assets/pdf-CGt7a9SS.js. Public curl confirmed the old URL returned HTML and the latest index referenced available replacement JavaScript chunks. A stale open tab after deployment can therefore interrupt parsing.
- Explicit reload prompt for failed lazy imports and parser worker bootstraps, without automatic reload or auth/storage clearing. Verified originals remain available through Resume; incomplete uploads require the same original file. Real parsing/validation errors remain distinct.
- Static asset fallback disabled. Hash routes work at /; /auth/callback explicitly returns the asset-bound app shell without redirect and with no-store, preserving the browser's OAuth query/fragment. HTML shell revalidates. API authentication and D1 bindings unchanged.
- Cloudflare native release guard checks new asset configuration and live shell, callback, missing-asset 404 and JavaScript/CSS MIME types after deployment. No migrations or local production build.

## GooeyNav
Exact official registry files: https://reactbits.dev/r/GooeyNav-JS-CSS.json
Docs: https://reactbits.dev/components/gooey-nav
Registry returned no dependencies or registry dependencies. Copied exact JS and CSS source rather than running an unnecessary shadcn initialization. src/GooeyNav.d.ts provides TypeScript integration; src/workspace-gooey-nav.tsx wraps it. Upstream license notice retained in docs/REACT_BITS_LICENSE.md (MIT + Commons Clause); integrated as part of SmartSpend, not a standalone redistributed component package.
- Real Overview, Transactions, Analytics, Documents hash links. Controlled active index follows current route and browser history. Full sidebar and Ctrl+K retained. Other routes have no falsely selected shortcut.
- Requested md/framed/15 particles/56 spread/600ms/300ms variance/0.5 gooeyness/0.5 wobble/hover settings. Theme tracks SmartSpend appearance; reduced-motion uses static links without mounting the WebGL renderer. Registry WebGL fallback retained.
- No new dependencies, services or financial data changes.

## Sidebar follow-up
The horizontal shortcut strip was removed in favor of applying the fluid selection effect to the existing nine sidebar links across Workspace, Statements and Manage. The exact registry files remain in the project, but the live sidebar uses a purpose-built SVG/WAAPI adaptation rather than mounting a full-sidebar WebGL renderer. One shared decorative surface measures the selected link and transfers 15 bounded particles between groups with a 600 ms arrival pulse. Active text uses theme contrast tokens; the actual links never move, and resize/rail changes remeasure the active pill. Motion preference and OS reduction disable the animation, rapid navigation cancels obsolete animations, and the mobile menu still closes on selection. Replaced the shortcut-strip regression with checks for all nine links, cross-group transitions, particle count, settled geometry, browser history, rail, reduced motion, and mobile navigation. Inspected the settled desktop screenshot. No GPU performance certification.

## Verification
Typecheck exit 0; 117/117 unit tests; 85/85 isolated Chrome checks; zero page errors, unexpected API routes or unhandled writes. New checks: controlled GooeyNav routes/back/reduced motion and narrow viewport; real CSV/XLS/XLSX extraction; simulated missing PDF module with preserved verified source, explicit reload and real synthetic PDF extraction, mocked staging. Unit tests cover errors and callback/404 responses. No real provider login, production financial writes, GPU benchmark or actual user PDF testing. Follow-up: application build 9a0284a completed successfully; live obsolete PDF module returns 404 text/plain. The latest sidebar includes all ten routes, including Profile. Historical 85-check result above is superseded by 91/91 current isolated checks. See [43_SUBMISSION_RELEASE.md](43_SUBMISSION_RELEASE.md). Local skill router unavailable; source inspection, official registry and Chrome verification used.
