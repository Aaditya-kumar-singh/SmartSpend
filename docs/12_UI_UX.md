# 12: UI/UX specification
The interface has ten workspace views, five color palettes, light/dark/system modes, an optional dock, menu or icon rail, original pointer-responsive login artwork, account profile and dropdown, and an SVG favicon. Page guides, request-driven loading, highlighted suggestions and the discard confirmation help users complete the import and review workflow. An earlier application revision, 9a0284a, passed 91/91 isolated Chrome checks, including mocked auth and correction flows. See [43_SUBMISSION_RELEASE.md](43_SUBMISSION_RELEASE.md).
Desktop >=1024 sidebar 220–240px, fluid content, period/scope and Import action. Tablet rail; mobile accessible drawer/list, no scaled desktop. Report filters persist in memory across views, reset on reload/session change, and are not serialized to the URL or stored with sensitive account/search terms.
| Screen | Content and actions |
|---|---|
| /overview | Income, gross/net/refund, review, trends, recent, Explain My Total, scope/coverage |
| /transactions | Search, filters, native table date/merchant/category/account/type/amount/status, bulk edit/export, source drawer |
| /documents | Multi-upload, source chunk progress and browser extraction progress separately, account/date/counts, resume/retry/duplicate |
| /documents/:id/preview | Raw source + normalized mapping/table, issues, selected approval |
| /review | Queue by issue/severity/document, correct/reject, next/previous |
| /reconciliation | Duplicates/transfers/card payments/refunds/settlements; two-sided evidence and impact |
| /accounts | Masked accounts, ownership confirmation, coverage, verified balances only |
| /analytics | Month/category/merchant/payment/account, filters/table equivalents/export |
| /rules | Aliases/category rules/profile mapping, priority/scope/preview |
| #settings | Palette, mode, density, sidebar, motion, default currency, startup page and reset preferences |
| #profile | Account identity, display name, provider, verified-email recovery and session management |

Upload -> status -> type/account/map -> preview -> fix blockers -> approve explicit selection -> ledger/remaining review. No fake progress; distinguish upload, extraction, staging, paused, review and quota failures. Password browser-only. Closing tab pauses local extraction; resume from retained source. Show file limits before upload. Remote session-expiry/disconnect supports safe retry, no offline server commit. Desktop split preview, mobile stacked. Reconciliation compare source dates/ref/amount -> show metric effect -> confirm/reject reason -> update -> undo. Competing matches keep both until proof. Explain total opens formula/contributors/exclusions/version/currency and exact source locator. Refund-only periods visible; mixed currencies separate. No documents CTA, no match, load/error, partial data and stale conflict states.
AA target: labelled controls, keyboard, focus, status/error association, chart table fallback, no hover-only features. 200% zoom/320 CSS px reflow except justified table scroll. Mobile cards for transactions. Verify date/filter reset, bulk counts, long merchant names, zero/negative values. Stage 6 implements hash-based navigation (#overview, #transactions, #documents, #review, #reconciliation, #analytics, #accounts, #rules, #settings), responsive sidebar/rail/mobile menu, report filters, native tables and charts with exact-value alternatives, system theme. Later work added the dedicated review queue, source/correction/audit drawer, mobile transaction cards, raw/normalized workbench, reconciliation comparisons and rule preview.

All ten routes use hash navigation, including #profile. The account menu supports hover, tap, keyboard and direct local sign-out. No PII in route hashes. See 40–43 for verification scope; full screen-reader/hosted authenticated acceptance remains open.
