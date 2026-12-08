# Workspace guidance and loading states: 2026-12-08

## Experience
The Overview opens with a five-step guide to importing statements and reading reports. On the other nine workspace pages, open the page-specific guide when you need help.

Select **Highlight section** to scroll to the relevant controls, outline them and move keyboard focus there. You can clear the outline yourself; navigating to another page clears it too. If a section is not available yet, the guide explains what to do first. It does not approve, change or upload financial records, track completion or store financial data.

Contextual instructions cover accounts/currency, supported statement uploads and OCR, source preview, suggested mapping and balance validation, approval, reconciliation and duplicate checks, categories, report filters, audit evidence, export, manual entry, settings and profile. Existing dock, hamburger, and rail navigation remain unchanged. The overview guide opens on each visit; other guides start collapsed. Theme tokens and reduced-motion preferences are respected.

## Loading
Shared spinner/skeleton/status component is driven by existing requests and added request state: auth/bootstrap, workspace readiness, documents and source preview, import progress, original retrieval, initial mapping and normalization, review queue and row approval, account list, reconciliation, classification, financial reports, transaction pagination, export and profile loading. Document list distinguishes loading, request failure/retry and actual empty data. Mapping waits for saved configuration and accounts; failed initial load provides retry rather than an editable incomplete mapping. Loading indicators reflect the actual request or processing state. They do not introduce artificial delays or invent progress percentages. Detailed upload and OCR progress remains available.

## Verification
144/144 unit tests and TypeScript passed. 16/16 isolated Chrome guide checks and 8/8 mapping-recovery checks passed: delayed requests, empty-state handling, failure/retry, actual element focus/outline, route cleanup, unavailable target messaging, all ten workspace pages and 320/390/768/1440px layouts. A duplicate React key between the page heading and guide was found during testing and corrected.

Browser APIs mocked; no external calls, financial mutations or private production access. The custom project skills directory was unavailable; used existing theme/style code and Playwright. Full historical UI suite, actual authenticated deployment acceptance and visual review of saved screenshot are separate.
Reproduce: node qa-independent/verify-workspace-guide.mjs
