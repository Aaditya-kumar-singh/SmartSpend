# Guided statement recovery and review: 2026-12-08

## User experience
When the opening and closing balances appear under clear labels before the transaction header, SmartSpend suggests both values, provided they can be parsed using the selected currency and number format. It never presents a calculated total as a balance reported by the source.

Dates in the parsed sample can suggest oldest-first or newest-first ordering. If the dates are equal or mixed, the order remains undecided. Running balances can also warn that the selected account type does not match a bank asset or card liability convention.

Select **Use suggested balances and order** to apply the suggestions after checking the original. The system does not change the mapping automatically, and the existing revision rules still apply.

Saved mapping settings are visible after normalization. On mismatch/incomplete results, the existing normalized GET route produces read-only, workspace-scoped row diagnostics using the same source order and account convention as validation. Up to 25 discrepancies are displayed with source locator, expected and actual balance, and total count.

Existing saved mappings are supported without database migration. Overall closing mismatch remains visible in the existing balance summary. Approval blocked messages give corrective instructions and a direct revise action when the mapping is revisable.

Conservative narration/sign rules suggest economic types for recognizable salary, purchase, refund, fees and cash withdrawals. Ambiguous credits, ownership transfers, gateway entries and reversals are not inferred. The user must choose/verify economic type and audit reason. Ordinary rows hide reversal controls by default; an explicit advanced option remains available. Blocked rows do not expose approval/reconciliation controls in the document view.

Bulk review is limited to the currently loaded normalized page (up to 25 rows). It requires explicit selection, a valid type for each selected row, an audit reason and final acknowledgement. Each approval uses the existing authenticated API, with existing direction, duplicate, balance, capacity and audit protections. The approvals run sequentially, rather than as one atomic batch.

If a request fails, SmartSpend stops submitting the remaining rows, reports the acknowledged approvals and explains the failure. It then refreshes the ledger. This workflow does not bypass review or post transactions automatically. Closing/navigating away from an unmounted bulk review stops further requests after an in-flight approval. A shared reason is applied to selected rows only.

Existing mapping revision and locked evidence limits remain.

## Verification
- 151/151 unit tests; TypeScript passed.
- Actual Hono/SQLite acceptance of reconstructed 18 pasted source rows (41 API requests): wrong source order and wrong card account each yield nine running balance discrepancies, blocked approval, then revised correct mapping yields ten candidates, zero invalid, opening INR 10000.00, closing INR 30320.50, net movement INR 20320.50. Ten explicitly reviewed approvals yield income INR 45000.00, net expense INR 19679.50, one neutral transfer. No private original file or hosted session used.
- 7/7 focused Chrome checks with mocked APIs: existing mismatched mapping, one-click balance/order recovery, suggestions without selection, reversal toggle, explicit bulk confirmation, partial failure stop and notice after remount, mobile layout. Existing 8/8 mapping recovery checks passed.
- 13/13 authentication/isolation groups and both OCR API scenarios passed locally.
- No production financial writes, schema change, paid dependency, or live bank integration changes. Custom skills router unavailable. Real authenticated deployment acceptance and arbitrary unfamiliar layout recognition remain separate.
Reproduce: node qa-independent/verify-statement-balance-recovery.mjs; node qa-independent/verify-bulk-statement-review.mjs
