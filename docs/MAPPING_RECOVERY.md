# Financial mapping recovery: 2026-12-08

During statement testing, SmartSpend correctly identified the transaction header at row 8. However, the mapping form allowed row 4 (account metadata) to be selected. Submitting that configuration returned the API error INVALID_MAPPING. The form now highlights the suggested header, validates the selection before submission and explains how to recover.

## Changes
- Suggested header uses the mapping source's first preview page and stable row ID, so later preview pages do not substitute another header. The matching evidence row and dropdown option are labeled.
- Use suggested mapping restores the detected column indices and amount mode without changing the selected account, dates, sign convention or supplied balances.
- Choosing a different row warns the user. Rows with fewer than three nonblank headings cannot be valid transaction mappings. Unknown multi-column headers remain eligible for manual mapping.
- Before submission, validate active confirmed account, required columns, unique indices, nonblank headers, paired balances, currency/number parsing and the existing shared mapping schema. Invalid submissions are stopped even if the submit event is triggered directly.
- Known mapping/normalization API errors now show recovery instructions. An all-invalid live sample warns without hiding the source or bypassing financial validation. Backend checks and original documents are unchanged.
- Updated upload copy to mention supported English scanned PDFs.

## Verification
TypeScript passed; 144/144 unit tests passed including six new mapping-validation tests. Eight isolated Chrome checks passed with a synthetic reconstruction of the reported row-4/row-8 scenario, real normalization preview and mocked API responses, including a forced invalid submit (no POST), one-click recovery, duplicate columns, paired/numeric balances, server-error recovery, valid requests and mobile width. No page errors. No private production account data was accessed or modified. This is a form validation improvement, not universal PDF layout recognition.

Reproduce: node qa-independent/verify-mapping-recovery.mjs
