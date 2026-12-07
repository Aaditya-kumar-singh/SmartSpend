# 40 — Workbench verification and release safety (2026-12-07)

## Changes and audit findings

- Document pipeline: completed documents mark all four stages done; active stages expose aria-current. Split workbench shows raw rows or original PDF alongside mapping; switching documents clears obsolete original preview. Local sample normalization does not approve data. New account dialog exposes errors.
- Evidence drawer: mounted per transaction, cancels obsolete detail/source reads, validates transaction identity and audit revision, blocks dismissal and repeated correction submission while saving, refreshes header from confirmed record. Actual bounded raw-source retrieval uses the existing reconciliation evidence endpoint, with inline locator fallback and retry. Serialized locator JSON is parsed before display. Tab keyboard navigation and mobile drawer tested.
- Reporting: shared filters persist across views only within the mounted app, not browser storage. Removes legacy unscoped sessionStorage filter entry; resets on unmount and refresh. Browser appearance preferences remain persisted. Changing default currency synchronizes active currency and clears account scope when currency changes; Reset preferences restores all report filters. Existing financial totals, allocation semantics and export snapshot validation remain unchanged.
- Mobile cards: signed amount stays neutral in color, avoiding any inference that credits are income.
- Reconciliation: obsolete candidate and gateway component requests cancelled, candidate response identity checked; anchor selection and reason reset on switching. Explicit undo reason required. Server-side revision, allocation and financial guards unchanged.
- Review triage counts and rule matching are current-page estimates. Potential rule overlaps are not definitive conflicts. Explicit approval remains required.
- Original user-reported 72/73 regression was independently rerun at 73/73, then three additional defects were reproduced: stale drawer data, missing serialized PDF page/row, explicit USD override surviving preference reset. All three fixed.

## Verification
- npm run typecheck: exit 0.
- npm test -- --maxWorkers=1: 110/110, 10 files.
- node qa-independent/verify-ui-refresh.mjs: 82/82, zero page errors, unexpected routes or unhandled write attempts. Two explicitly intercepted synthetic correction POSTs tested (409 rejection and 201 success), exact target and revision checked. No API calls to a real server and no database writes.
- Nine new browser checks: explicit currency override and filter privacy; actual serialized PDF locator and source cells; delayed drawer response; correction rejection/success and keyboard audit navigation; populated mobile transaction cards/drawer; delayed reconciliation candidates; populated document mapping and account dialog; review triage and approval reason; live rule preview.
- Existing 73 checks retained: auth, responsive sizing, 10 theme combinations, settings, pointer interactions, chart filters, PDF zoom, upload validation and navigation.
- Latest local evidence: release/ui-refresh/verification.json (ignored by Git).
- Scope: mocked auth and financial API fixtures. Actual provider login, two-user hosted isolation, full valid import/approval/reconciliation mutations and all populated layouts/theme combinations have not been retested on this revision. Gateway request guard was source-reviewed, not separately exercised. No WCAG certification or performance guarantee. Cloudflare native GitHub build remains release route; no local production build.
- No third-party dependency or paid service added. Project SKILLS/ACTIVE router and registry unavailable in permitted LocalMCP root; direct source review, API contract checks and Chrome verification used.
