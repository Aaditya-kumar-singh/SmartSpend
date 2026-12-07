# 37 — UI/UX refresh (2026-12-07)

## Design review and changes

| Area | Issue | Change |
|---|---|---|
| Authentication | Generic centered form, duplicate-looking actions | Split layout, original local isometric ledger/chart/coin illustration, consistent wordmark, full-width sign-in and Google buttons, tertiary signup/recovery links; responsive compact art header |
| Application navigation | Flat nine-item menu, weak hierarchy | Workspace, Statements and Manage groups; active accent marker, tooltips and compact tablet rail |
| Buttons | Primary, secondary and destructive actions looked alike | Solid primary, bordered secondary, text actions for reset/account links, danger-styled discard; visible keyboard focus and disabled states |
| Reports | Repeated isolated cards, weak data emphasis, income bars lacked visible values | Consolidated metric strip, explicit monthly income/expense labels and values, preserved exact-data tables |
| Statements and review | Weak upload affordance, inconsistent form controls | Dashed upload panel, consistent input spacing, form control sizing, improved destructive/approval action distinction |
| Analytics tools | Inconsistent historical-rate textarea and section layout | Full-width rate input, clear calculation action and panel spacing |
| Responsive/theme | Inconsistent component surfaces and spacing | Shared forest-green/neutral light and dark tokens, 44px control targets, scoped table scrolling and reduced-motion support |

No new packages, web fonts, image requests, remote asset dependencies, migrations or financial logic changes. SVG is a decorative illustration, not a chart of actual account data; the login page does not fabricate balances or testimonials. System theme retained. The dashboard keeps actual approved-ledger values and existing scope and privacy disclosures.

## Viewport-height correction
After owner screenshot feedback, the desktop artwork is bounded to the actual dynamic viewport height, with flexible illustration space and compact form spacing at heights below 800px and 640px. Normal login fits tested desktop viewports without scrolling; longer signup/error states retain natural scrolling. The expanded local Chrome regression passed 48/48, including 12 desktop fit checks (1920×1080, 1649×814, 1366×650, 1280×630, 1024×576, 800×600 in both themes) and two short signup reachability checks. Live verification remains separate.

## Personalization follow-up
Five themes and functional browser-local preferences were implemented and checked in the expanded 65/65 Chrome regression; see [38_PERSONALIZATION.md](38_PERSONALIZATION.md). Earlier results below are historical.

## Verification

- TypeScript validation exit 0.
- Vitest 110/110 (10 files).
- Actual local source rendered in isolated Chrome with mock read-only financial endpoints and mock auth bootstrap: 34/34 checks. Both themes, 9 app views, widths 320/390/768/1440; login additionally 1024. Mobile menu, empty sign-in validation, password visibility, signup and forgot-password navigation verified.
- Zero page errors, unexpected routes or mutation attempts. No real Supabase login, email delivery, authenticated financial workflow or production visual test was performed.
- Desktop login and overview screenshots visually inspected. Local screenshots and JSON: release/ui-refresh/ (ignored by Git).
- Reproduce: node qa-independent/verify-ui-refresh.mjs.
- This is not a full WCAG certification or comprehensive testing of every populated deep workflow. Production cloud build and live smoke verification remain separate.

The custom project SKILLS/ACTIVE router was not present at the allowed LocalMCP root. Used repository design specification, source inspection, native React/SVG/CSS and browser verification. No third-party skill or package installed.
