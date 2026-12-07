# SmartSpend brand mark

The original trend-arrow badge is replaced by a flat S monogram using a deep forest background (#173e32) and ivory letterform (#f3f6ed). One local SVG (`public/favicon.svg`) serves the browser tab, authentication screens, dock header, icon rail and hamburger drawer; the cache version is bumped to v2. No images, fonts or external services are required. The wordmark and theme controls remain unchanged.

Verification: TypeScript passed and `node qa-independent/verify-brand-mark.mjs` passed 12/12 isolated Chrome checks across light/dark login, 320/1440px login, favicon fetch/decode and all three workspace navigation modes. No page errors or remote financial writes. Production visual review is separate. The project-local skills router was unavailable; used existing design tokens and directly authored SVG.
