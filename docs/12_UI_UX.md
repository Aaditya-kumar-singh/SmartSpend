# 12 — UI/UX specification
Current refresh: see [37_UI_REFRESH.md](37_UI_REFRESH.md). All nine application views and the auth entry were rendered in isolated Chrome with mocked read-only APIs, both themes and responsive widths 320–1440px. No financial logic or authentication provider configuration changed.
Desktop >=1024 sidebar 220–240px, fluid content, period/scope and Import action. Tablet rail; mobile accessible drawer/list, no scaled desktop. Preserve filters via URL without PII; browser back restores.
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
| /settings | Theme/currency, AI opt-in, storage/deletion, optional integrations |

Upload -> status -> type/account/map -> preview -> fix blockers -> approve explicit selection -> ledger/remaining review. No fake progress; distinguish upload, extraction, staging, paused, review and quota failures. Password browser-only. Closing tab pauses local extraction; resume from retained source. Show file limits before upload. Remote session-expiry/disconnect supports safe retry, no offline server commit. Desktop split preview, mobile stacked. Reconciliation compare source dates/ref/amount -> show metric effect -> confirm/reject reason -> update -> undo. Competing matches keep both until proof. Explain total opens formula/contributors/exclusions/version/currency and exact source locator. Refund-only periods visible; mixed currencies separate. No documents CTA, no match, load/error, partial data and stale conflict states.
AA target: labelled controls, keyboard, focus, status/error association, chart table fallback, no hover-only features. 200% zoom/320 CSS px reflow except justified table scroll. Mobile cards for transactions. Verify date/filter reset, bulk counts, long merchant names, zero/negative values. Stage 6 implements hash-based navigation (#overview, #transactions, #documents, #review, #reconciliation, #analytics, #accounts, #rules, #settings), responsive sidebar/rail/mobile menu, report filters, native tables and charts with exact-value alternatives, system theme. Review currently reuses document workflow and category edits live in Rules; not yet dedicated centralized queue or inline tracker edit. CSS adjustments for long headings, dark header contrast, 44px targets and named scroll regions made after QA; new visual verification pending. No PII in route hashes; filter state is in memory and not persisted across all navigation. See 28.
