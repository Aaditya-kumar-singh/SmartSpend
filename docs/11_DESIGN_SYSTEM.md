# 11: Design system
Personalization: src/themes.css defines five original palette token sets in both modes; src/preferences.ts validates and applies browser-local preferences, and src/settings-screen.tsx presents live choices. Explicit modes override OS mode. Forest remains the default. Graphite uses sharper corners, Sandstone editorial headings, Iris softer corners; density and desktop navigation are independent. See docs/38_PERSONALIZATION.md.
Current visual refresh (2026-12-07): original forest-green and neutral design tokens in src/design.css, grouped navigation, consolidated metric strip, restrained borders, explicit primary/secondary/text/destructive actions, and legible native forms/tables. Original SVG artwork is used on the login/signup/recovery entry layout. The later ambient CSS layer adds restrained, theme-aware cursor lighting and the sidebar uses bounded SVG particle transitions; financial values and hit targets remain stationary.

No external runtime assets or new dependencies. The Unicorn artwork was reverted. The Settings gear and branded SVG favicon are consistent with the current identity. Historical reference palette below is superseded by the implemented tokens. See docs/37_UI_REFRESH.md.
| Token | Light | Dark |
|---|---|---|
| background | #F8F9FB | #0B0D10 |
| surface | #FFFFFF | #15181D |
| text | #111318 | #F5F7FA |
| muted | #6B7280 | #9CA3AF |
| border | #E5E7EB | #272B33 |
| primary | #111318 | #F5F7FA |
| finance | #047857 | #34D399 |
| success | #166534 | #22C55E |
| warning | #92400E | #F59E0B |
| danger | #B91C1C | #F87171 |
| info | #1D4ED8 | #60A5FA |

Adapted from Jeevya tokens with proposed contrast improvements. Verify WCAG AA actual combinations, 4.5:1 normal text/3:1 large and relevant nontext. No color-only status. System sans or licensed local font; tabular numbers; 14px body/table, 12px metadata, 20–24 heading, 28–32 metrics. Spacing 4/8/12/16/24/32/48; radius 6 inputs, 8 panels, 10–12 selected cards; subtle borders. Visible focus, 44px touch targets where possible, reduced motion.
React DOM + Tailwind/CSS and inline SVG icons, responsive Vite SPA. Components AppShell, PageHeader, FilterBar, MetricSummary, native DataTable, TransactionRow, StatusTag, SourcePanel, ImportDropzone, MappingForm, ValidationSummary, MatchComparison, ReviewQueue, ChartWithTable, Empty/ErrorState, ConfirmationDialog, Toast. Accessible labels/table headers, dialog focus trap/return, status announcements. One primary action.

No ubiquitous cards, generic welcome, glassmorphism, oversize heading, fake data, decorative AI. Real loading/empty/errors, resumed imports, quota/disconnection states; readable dense desktop table and mobile list. Test 360/768/1024/1440px, light/dark, zoom, keyboard, long amounts/names.
