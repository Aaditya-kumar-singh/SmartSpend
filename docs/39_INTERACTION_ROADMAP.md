# 39 — Interactive experience and motion roadmap

## Research (2026-12-07)
Reviewed the actual component catalogs and examples:
- React Bits: https://reactbits.dev/get-started/index — depth, glare, magnet, animated content and backgrounds. License: https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md (MIT + Commons Clause).
- Aceternity UI: https://ui.aceternity.com/components/3d-card-effect — layered pointer-driven perspective.
- Magic UI: https://magicui.design/docs/components/interactive-hover-button — tactile interactive actions.
- Motion: https://motion.dev/docs/react-animation — hover/press and layout animation patterns.

Original React/CSS/SVG implementation, not copied third-party components. No new dependency, external assets, paid service or third-party installer. No new backend endpoints, migrations, authentication changes or financial mutations.

## Implemented
- Login: perspective scene, original SVG ledger, orbit ring, layered statement/insight cards, cursor lighting and bounded X/Y tilt. Pointer events schedule at most one pending animation frame; reset on leave/cancel; cleanup on unmount. No continuous 3D loop or WebGL renderer. Decorative art excluded from accessibility tree. Theme color retained, compact mobile art and existing short-height login layout preserved.
- Controls: primary shine on hover, subtle shadow/press feedback, busy submit spinner, navigation icon motion, theme tile hover, metric and bar hover. Disabled states and focus indicators retained. No magnetic displacement of click targets. Reduced-motion preference and OS preference honored.
- Documents: drag-and-drop on existing upload panel, native file chooser retained, shared import validation and existing file limits. Dropping more than ten files rejected before network requests. No new financial writes in tests.
- Verification: typecheck and 110/110 unit tests passed; 68/68 isolated Chrome checks passed, zero page errors, unexpected API routes or writes. New checks cover real pointer tilt/reset and OS reduced-motion fallback, button shine and press feedback, drop feedback and count-limit validation. Existing 65 checks cover responsive layout, five palettes in two modes, preferences and login interactions. Desktop login screenshot reviewed. Actual valid file drop uses the existing import function but was not exercised against a live server. No full GPU/frame-rate or production authentication claims.

## Next phases
1. Functional analytics: keyboard-accessible chart point details and actual filter drill-down, retaining exact-value tables, negative/refund semantics and currency scope.
2. Workspace flow: transaction mobile layouts, collapsible filter controls, clearer import/mapping/preview stages and data-aware empty states. Preserve explicit approvals and evidence.
3. Motion polish: bounded transitions for user-triggered state changes; no animated financial totals, cursor replacement, continuous decorative effects or delayed error displays. Validate touch and reduced-motion behavior.
4. Performance and release: profile actual low-end/mobile browser rendering, compare bundle size and responsiveness, keyboard/zoom/accessibility review, live deployment smoke checks. No claimed FPS or bundle performance without measurements.

Local project skill router/registry not present in permitted root. Used source inspection, documented component research, original native CSS/React/SVG and Playwright verification. No third-party code installed.
