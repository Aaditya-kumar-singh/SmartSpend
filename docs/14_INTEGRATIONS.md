# 14 — Optional external APIs

## Current implementation (2026-12-08)
- Frankfurter v2: explicit browser-side pair/date lookup and exact-date validation, no fallback to a different date; consolidated estimates with full versioned inputs and per-transaction rounding. No persistent cache. [Details](EXTENDED_FINANCE.md).
- [OCR](OCR_IMPLEMENTATION.md): bounded English local worker, same-origin pinned assets, no paid OCR API.
- [Setu bank sandbox](BANK_CONNECTIVITY_SANDBOX.md): operator-run synthetic adapter; actual provider access and hosted/live integration not verified.
- AI/IFSC enrichment remains disabled; no live banking or paid activation.

## Historical planning notes (superseded where conflicting)
Public APIs GitHub directory is discovery only; core needs no third-party enrichment or paid keys; hosted persistence needs connectivity.
Frankfurter [v1 docs](https://frankfurter.dev/v1/): historical FX query pair/date only. Proposed example https://api.frankfurter.dev/v1/2026-11-20?base=USD&symbols=INR (not tested). Validate positive finite rate/currency pair and effective date <= transaction date; frozen provider/effective/requested date/version; prior published business day on weekend with disclosure. Cache, bounded timeout/retry; no current-rate substitute. Missing FX separate totals; billed currency primary.
[Razorpay IFSC](https://github.com/razorpay/ifsc): lookup https://ifsc.razorpay.com/{IFSC}; validated confirmed IFSC only, prefer versioned licensed offline dataset. Identifies bank/branch not ownership. Cache and manual fallback, no account number sent. Verify terms/license.
Optional AI provider redacted category suggestions with consent/default off; structured output, timeout, rules fallback, no amount edits. No external OCR/live Plaid/AA for assignment. ReBIT schema reference only.
Tests mock malformed/timeout/rate-limit/currency mismatch/unknown IFSC/network disabled; optional live smoke non-sensitive only. Verify availability before enabling; endpoints not integration-tested. Server keys only via Wrangler secrets, never VITE_ variables. Non-sensitive D1 cache, bounded timeouts/subrequests; AI/FX/IFSC initially off. R2 disabled; no billing activation without approval.
