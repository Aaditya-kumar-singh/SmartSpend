# 20: ADRs and risks
These architectural decisions record the original proposed baseline, before implementation was verified. The follow-up decisions at the end document later changes. See the [current release](43_SUBMISSION_RELEASE.md) for test evidence and current limitations.
| ADR | Decision and tradeoff |
|---|---|
| 001 | React/Vite + Hono Workers; Cloudflare Free same-origin TypeScript |
| 002 | D1 checked INTEGER minor units + BigInt domain; finite currency/row bounds |
| 003 | Browser Web Workers + resumable D1 sessions; pauses on tab close, no independent server extraction |
| 004 | Immutable raw + canonical source links; audit/undo, extra tables |
| 005 | Registry + generic mapping; extensibility, review unknowns |
| 006 | Conservative evidence matching; fewer false merges, more review |
| 007 | Optional AI rules-first; privacy/reproducibility |
| 008 | Jeevya primary, ExpenseTracker secondary; selective web port |
| 009 | Separate currency, frozen optional FX; missing rates disclosed |
| 010 | Local development; remote Free Workers URL only after verified auth/isolation |
| 011 | Synthetic independent oracle; no universal bank claim |
| 012 | Source transaction date and refund-period recognition; negative categories possible |
| 013 | Private D1 source chunks; R2 disabled, no billing activation |
| 014 | D1 atomic batch assertions, bounded commands |
| 015 | Browser export worker using version-checked canonical pages |
| 016 | Audited corrections preserve raw and normalized evidence; block financial edits on linked records or verified-balance changes until explicit revalidation workflow exists. Source correction/approval limited to unavailable balance checks and no overlap. |
| 017 | Cloudflare Access human login plus independent RS256 app-token verification, exact origin and allowlist; per-issuer/subject hashed workspace, two remote evaluator workspaces cap; no public registration. Live auth, quotas and revocation must be verified before enabling remote mode. |

Risks: PDF layout/OCR error (high: review, balance/row checks); false duplicate merge (high: strong identity, one-to-one, undo); wrong signs/card payment (high: explicit conventions, golden tests); incomplete statements (high: coverage, no fake balance); dependency/upload security (high: pin/isolate); AI leakage/hallucination (high: opt-in/redaction/no mutation); scope/timebox (high: P0 gates); design license (medium: verify reuse); APIs unavailable (medium: cache/local fallback); mobile-to-web mismatch (medium: responsive tests). Additional high risks: 10 ms CPU/shared quota (real synthetic measurement, cap batches); client extraction trust boundary (raw source/preview/server validation, disclose); chunk storage (quota, verified digest, cleanup); stale writes (atomic assertions); auth bypass (verify JWT and scope). Open: versions, fixture layouts, optional provider, actual plan/quota and auth setup. Record ADR revisions, evidence and consequences.


## Follow-up decisions (2026-12-08)
- Account archive/restore retains immutable links and blocks new mappings using 0016; do not delete linked accounts.
- Optional FX uses exact transaction-date reference rates and suppresses incomplete estimates. No unconverted cross-currency sum.
- Manual-entry source is explicitly user-entered, not bank-issued. Plans are browser-local and self-reported, not a financial ledger or server backup.
- Local bounded OCR preserves original source; uncertain evidence requires review. Live AA access is not represented as enabled; sandbox only, real provider onboarding and consent still required. See [extended finance](EXTENDED_FINANCE.md).
