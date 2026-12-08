# SmartSpend implementation instructions
Read README and docs/22_CLOUDFLARE_FREE.md first. Consult the relevant numbered documents before editing code. Cloudflare Free baseline is reflected in all specifications; 03_FINANCIAL_RULES normative for economic semantics; 02_REQUIREMENTS controls scope. Update ADRs for decisions. Research dependencies officially, verify versions/license, no third-party install scripts without approval. Inspect existing files before edits.
- Build one tested vertical slice at a time in roadmap order; no unrelated changes.
- Exact integer currency minor units with checked bounds, decimal strings API. No guessed amounts/sign/date/currency/balance.
- Immutable raw + locators, staged approval, atomic audit, reversible duplicates; keep transfer legs, card payment neutral, refunds/reversals linked.
- Optional AI default off, consent/redaction, validated suggestions only, no financial mutation. Core works without paid keys or enrichment services; hosted API requires connectivity.
- Jeevya and ExpenseTracker reference patterns, web-first, avoid generic decoration and fake data; follow the current design system, use restrained theme-aware ambient lighting, preserve stationary financial controls, and verify keyboard/responsiveness.
- Test financial invariants, idempotency/concurrency and security; report actual checks, failures and limitations.
- No private financial data or secrets in Git; local-only until auth/security gates. No paid upgrade, R2 activation or reuse of unrelated databases without approval.
- Mark done only with evidence, keep docs and CHANGELOG current.
