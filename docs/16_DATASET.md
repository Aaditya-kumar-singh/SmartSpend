# 16: Synthetic assessment dataset
The original dataset plan called for 200 to 250 unique canonical records, plus overlaps, invalid rows and metadata, with a fixed seed covering September to November 2026. The statements are inspired by institutions but are not official bank documents. No real user data is used. Generate actual formats in local Node/TypeScript tooling: reviewed PDF generator, SheetJS CE XLS/XLSX, CSV serializer. Verify legacy XLS output/license; no fixture generation inside hosted Worker.
| Fixture | Format and purpose |
|---|---|
| HDFC-inspired | PDF withdrawal/deposit/running balance/repeated headers |
| ICICI-inspired | XLSX and XLS, metadata/sheets/serial dates |
| SBI card-inspired | PDF purchase/credit/payment/refund/fee/due |
| Axis-inspired | CSV delimiter/BOM/signed/quoted multiline |
| Gateway | CSV settlement ID, sales/refund/fee, merchant context |
| Unknown | CSV Booking Day/Details/Signed Value fourth profile |
| Overlap | duplicate and legitimate repeated equal transactions |
| Negative | corrupt/password/oversize/unknown dates/currency/formula |

Cases: card purchases -25000, settlement -25000/+25000, refund +2000; own transfer; one-sided; full reversal; gateway sale 10000/refund 1000/fee 200/settlement 8800; cross-month refunds, FX, cash. Manifest stable fixture keys, locator/disposition/canonical group/amount string and expected exact minor units/currency/type/category/expected inclusion. Track raw/metadata/invalid/duplicate/canonical/pending counts. samples/input, expected/ledger.json, metrics_by_currency.json, reconciliation.json, manifest and generator. Build independent expected ledger before serialization; manually verify known totals/balances, separate holdout. Include chunk manifest/digests, boundary-size file, paused import; originals <=5 MiB except rejection fixtures. The independent QA pack has now been generated and copied byte-identically to samples/input (7 original statements), samples/expected (6 JSON files), and samples/negative (4 rejection fixtures). The seven-file full API pipeline processed 246 raw rows, 218 approved canonical transactions, 10 duplicate source links and one pending transaction with exact golden totals in both currencies. Reproduce with node qa-independent/verify-full-import.mjs. The adapter is isolated SQLite, not deployed D1. See 29.
