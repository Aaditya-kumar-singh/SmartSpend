# 45: macOS-style workspace dock (2026-12-08)

The default navigation is a frosted-glass dock at the bottom center of the screen. It includes all ten workspace routes. The desktop icon tiles magnify according to mouse proximity, while the underlying link targets remain fixed. Section separators distinguish Workspace, Statements and Manage. The selected hash route controls the active tile and indicator, including browser back/forward. Tooltips support hover and keyboard focus. At widths up to 600px the dock becomes two rows of five touch targets; content and scroll padding reserve space for the dock and device safe area.

- Original React/TypeScript and CSS implementation inspired by macOS-style navigation; no third-party component copied or installed, no dependencies added.
- Existing theme palettes, typography tokens, motion preferences, Ctrl+K, top-bar account menu, authentication and real hash links are preserved. The Profile dock link opens the Profile page; the top-bar menu continues to handle account actions and sign-out.
- Existing persisted navigation preference `full` now means the default dock; `rail` retains the optional prior icon rail and mobile disclosure. No preference migration or clearing.
- No changes to financial API, auth logic, migrations, billing or data.

## Hamburger menu follow-up
Settings → Appearance → Navigation style offers macOS-style dock, Hamburger menu, and Icon rail. Hamburger mode stores `hamburger` in the existing validated preference object, removes the dock and sidebar, and displays a top-left toggle opening a native modal navigation drawer. All ten routes use shared grouped links; route selection closes the drawer and focuses main content. Escape, backdrop dismissal, close button, active indicators, light/dark tokens, reduced motion and local preference persistence are retained. The default dock and existing rail remain unchanged.

Follow-up verification: TypeScript exit 0, 117/117 unit tests and 94/94 isolated Chrome checks; zero page errors, unexpected API paths or unhandled writes. New check covers switching all three styles, persisted hamburger preference, ten links, active route, keyboard dismissal and focus, backdrop click and 320/390/768/1440px layouts. No live provider tests or production financial writes.

## Local verification (dock introduction)
TypeScript exit 0; 117/117 unit tests; 93/93 isolated Chrome checks with zero page errors, unexpected API paths or unhandled writes. The first browser run was 92/93 because the new dock test counted links before the app mounted; added an explicit wait and reran the entire suite successfully. Tests exercise ten routes, light/dark palettes, 320/390/768/1440px layouts, mouse magnification and neighbors with stable hitboxes, browser history, reduced motion, mobile targets, optional rail, account menu and synthetic authentication. Screenshots captured in ignored release/ui-refresh/dock-hover.png and dock-mobile.png.

No live authenticated browser verification, physical-device test, formal accessibility certification or visual sign-off claimed.

The project-local custom skills router is unavailable at the current allowed root. Used existing design requirements, source inspection, React/CSS and Playwright/Chrome verification. Native Cloudflare Builds remains the release path.
