# 03: Financial semantics (normative)
A negative signed amount represents an outflow or purchase. A positive amount represents a receipt, refund or card repayment. For credit cards, negative amounts increase debt and positive amounts reduce it. The original DR/CR notation is retained separately.

The system parses decimal source values using BigInt and the supported ISO currency exponent table. D1 stores `amount_minor` as an INTEGER. The absolute amount is limited to 100000000000 minor units, with at most 10000 canonical rows per workspace (including superseded rows) and a total absolute amount no greater than 10^15. Bindings are checked for safe integers; domain arithmetic uses BigInt. The API returns decimal strings and rejects excess precision or unknown currencies. It does not convert financial values to binary floats or sum them using REAL.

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

A credit is not necessarily income. Review unknown peer-to-peer payments. Verified loan principal and wallet top-ups are movements of funds, while fees are expenses. A confirmed one-sided card settlement is neutral, with a warning about its missing counterpart. A transaction can be approved as Uncategorized if its amount and economic type are verified. Transactions with an unknown economic type remain excluded.
Aggregate approved non-superseded canonical rows by currency and transaction_date inclusive. Gross expense = positive expense contributions; net = gross minus refund/reversal adjustments; income net of income reversals/refunds. Income less expenses is NOT account balance/net worth. Refund recognized in refund period and original category if matched; allow negative groups, use signed bars. Account filters don't reinterpret transfer. Review absolute amounts by currency, unknown amount count separate. All metrics, drilldown, exports share query/version.
For a bank account, the closing balance equals the opening balance plus signed flows. For a card liability, subtract signed flows instead. Check running balances in source order. Opening balance, closing balance and payment-due rows are metadata, not transactions. If balances are absent, the check is unavailable. Even a matching balance does not prove that every row was extracted correctly.
FX rate canonical decimal TEXT; exact rational BigInt conversion. FX billed amount primary; original foreign value metadata, no second purchase. Optional frozen historical provider rate effective <= transaction date, half-even target minor-unit rounding, no current-rate fallback. Missing conversion => separate totals and warning.
