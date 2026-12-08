# Stage 5: Deterministic categorization

This is a historical stage report. The status and results below describe that stage, not the latest release. See the [current release](43_SUBMISSION_RELEASE.md) for newer evidence.

Status: locally verified categorization vertical slice; no external AI service or remote deployment.

## Implemented
- Migration 0008: 15 default categories, custom category/archive, classification rules/settings/state/commands, independent metadata revision, audited atomic updates.
- shared/classification.ts: normalized narration, whole phrase and exact matches, account/type scope, higher rule priority, equal-priority conflict abstention, canonical merchant aliases, deterministic merchant and payment cues. Opaque narrations and ambiguous signals stay for review.
- worker/classification.ts: settings, paginated previews, category creation/archive, rule creation/disable, reviewed bulk/manual apply. Commands are bounded to 10 selected approved rows; server recomputes suggestions and validates current settings, transaction revision and metadata revision atomically. UUID retries checked with SHA-256 payload fingerprint. Manual assignments protected from suggestion overwrite.
- src/classification-screen.tsx: category/rule management, preview explanations, selected batch confirmation, manual correction and Learn rule form populated from a reviewed transaction. Rules are explicitly saved; existing rows only change through explicit apply.
- Metadata changes retain original description, dates, amounts, currency, economic type, source links and economic revision. Existing assignments retained on category archive; new suggestions ignore archived targets.

## Executed checks
- Wrangler 0008 local migration: 15 SQL commands successful.
- 68/68 Vitest tests in six suites (19 new categorization cases), including Swiggy order vs Instamart, Netflix, opaque references, Amazon Pay, competing merchant signals, scope, priority, disabled/archive rules, aliases, exact/phrase and payment methods.
- 13/13 original Node SQLite core-schema regression checks.
- Dedicated Playwright browser/API scenario passed (42.6s): suggestion batch, exact replay, stale revisions/settings, custom category, scoped rule, protection of manual correction and atomic rejection, browser apply, disabled rule/archived category, unchanged financial totals.
- Initial production build detected implicit-any test array; fixed type annotation. Rebuild and typecheck exit 0; Worker JS 319.14 kB and initial client JS 368.12 kB (gzip 110.85 kB); nonfatal preexisting Zod annotation warnings.
- Full 10/10 Playwright browser/API regression passed (1.1m) on isolated local D1 and port 5174. Includes all earlier reconciliation and upload scenarios.
- No additional dependency installation, external AI/paid service, remote cloud resource changes or real customer statements.

## Limitations and next steps
Suggestions on approved transactions, not automatic ledger writes or pre-approval economic inference. Built-in dictionary is intentionally small; no broad merchant directory or measured held-out accuracy. Rules support exact/whole-phrase only, maximum 100 per workspace, category cap 100; rule replacement through disable/create, no edit/re-enable. Merchant aliases are scoped classification rules; no separate merchant directory UI. Review applies up to 10 displayed rows; no all-filter bulk operation yet. Linked refunds/reversals must inherit the original category via allocated financial breakdown in Stage 6 (multi-category refunds require allocation-aware split); currently no authoritative category expense breakdown. Optional AI remains off/unimplemented. Custom SKILLS/ACTIVE unavailable; LocalMCP, Wrangler, Vitest and Playwright used. Final responsive UI/UX, tracker, analytics, exports, comprehensive fixture pack, public auth, remote CPU/quota validation remain pending.
