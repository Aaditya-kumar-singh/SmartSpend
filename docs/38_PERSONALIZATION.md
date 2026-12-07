# 38 — Personalization and working settings

## Behavior
- Forest, Ocean, Graphite, Sandstone and Iris; each supports light and dark modes. System mode responds to OS changes; explicit mode overrides it.
- Preview tiles are selectable radio controls. Palette changes apply to reports, navigation, buttons, forms and the sign-in artwork. No external assets.
- Desktop spacing: compact, comfortable, spacious. Navigation style: macOS-style dock (default, stored preference `full` retained for compatibility), hamburger menu (left modal drawer), or optional icon rail. The dock adapts to a two-row touch layout on narrow screens. See [45_WORKSPACE_DOCK.md](45_WORKSPACE_DOCK.md).
- Reduced motion follows the system or forces reduction.
- Default reporting currency initializes reports and synchronizes the active report currency, clearing account scope when currency changes. It does not convert or mutate transactions. All 16 supported currencies are selectable as defaults.
- Start page is used for a URL without a valid explicit route. Valid hash routes retain priority.
- Browser-local preference object is allowlist-validated, versioned, persisted, and synchronized across tabs. No account identity or financial data stored in the preference object. Storage errors fall back to in-memory settings. Reset preferences restores appearance and report filters, including an explicit currency override. Report search/account filters remain in memory and reset on reload or session change. See 40 for the fix.
- Original authentication and workspace privacy rules unchanged. Preferences are device/browser-specific, not cloud-synced.

## Typography (2026-12-08)
Global font family, scale and weight profiles are independent browser-local preferences with a live preview and typography-only reset. Six device-local font stacks, four sizes (95%, 100%, 115%, 125%) and four relative weight profiles preserve heading hierarchy. Defaults retain the existing design. See [44_TYPOGRAPHY.md](44_TYPOGRAPHY.md).

## Historical evidence (2026-12-07)
- Typecheck exit 0; 110/110 unit tests.
- 65/65 isolated Chrome checks, zero page errors, unexpected API paths or mutation attempts.
- All ten palette/mode combinations tested on Settings and Overview, including mobile containment at 320/390px and desktop 1440px; six key text contrast pairs per combination >=4.5:1.
- System mode changes, explicit mode, real layout sizes, motion, reload persistence, default currency and report reset, startup route, same-origin cross-tab sync, pre-sign-in theme, reset isolation and invalid preference fallback verified.
- Existing 48 UI checks retained, including viewport-height correction and nine application screens in both modes.
- Reproduce: node qa-independent/verify-ui-refresh.mjs. Screenshots and verification JSON in release/ui-refresh/ (local, ignored).
- Isolated mocked read-only API and auth bootstrap, not actual signed-in production workflow. Full accessibility certification is not claimed.
- No new packages, paid services, migrations, financial writes, or local production build. GitHub native Cloudflare build is the release path.

Project-local custom skills router unavailable at allowed root. Used existing repository design specification, source review, React/CSS and Playwright/Chrome verification.
