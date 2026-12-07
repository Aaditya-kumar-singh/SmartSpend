# 03 — Financial semantics (normative)
Signed amount: negative outflow/purchase, positive receipt/refund/card repayment; for card negative increases debt and positive reduces debt. Preserve source DR/CR separately. Parse source decimal strings with BigInt and supported ISO currency exponent table. D1 INTEGER amount_minor; abs <= 100000000000, <=10000 canonical rows/workspace including superseded; total absolute <=10^15. Checked safe integer at binding boundary, BigInt domain arithmetic. Reject excess precision/unknown currency; API decimal strings; no binary float conversion or REAL sums.

| Type | Sign | Expense impact | Income impact |
|---|---|---|---|
| purchase/fee/interest_charge | - | absolute amount | 0 |
| income/interest_income | + | 0 | amount |
| purchase_refund | + | -amount | 0 |
| reversal | opposite original | negate original allocated expense contribution | negate original allocated income contribution |
| internal_transfer/card_payment | either | 0 | 0 |
| cash_withdrawal | - | 0 if tracked cash transfer, else separate unallocated cash outflow | 0 |
| gateway_sale | + | 0 | amount in merchant context |
| gateway_refund | - | 0 | -absolute amount in merchant context |
| gateway_fee | - | absolute amount | 0 |
| gateway_settlement | either | 0 | 0 |
| unknown | either | excluded pending review | excluded |

Credit is not automatically income; unknown P2P review; verified loan principal/wallet topup movement, fees expense. Confirmed one-sided card settlement neutral with warning. Category uncertainty can be approved as Uncategorized if type/amount verified; unknown economic type excluded.
Aggregate approved non-superseded canonical rows by currency and transaction_date inclusive. Gross expense = positive expense contributions; net = gross minus refund/reversal adjustments; income net of income reversals/refunds. Income less expenses is NOT account balance/net worth. Refund recognized in refund period and original category if matched; allow negative groups, use signed bars. Account filters don't reinterpret transfer. Review absolute amounts by currency, unknown amount count separate. All metrics, drilldown, exports share query/version.
Bank closing = opening + signed flows. Card liability closing = opening - signed flows. Check running balances in source order; nontransaction opening/closing/due are metadata. Missing balances unavailable, matching balance not proof of correctness.
FX rate canonical decimal TEXT; exact rational BigInt conversion. FX billed amount primary; original foreign value metadata, no second purchase. Optional frozen historical provider rate effective <= transaction date, half-even target minor-unit rounding, no current-rate fallback. Missing conversion => separate totals and warning.
