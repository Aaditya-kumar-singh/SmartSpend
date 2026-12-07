# 21 — Submission checklist
Historical rubric checklist. Current evidence and outstanding release gates are in [FINAL_ACCEPTANCE_CHECKLIST.md](../qa-independent/FINAL_ACCEPTANCE_CHECKLIST.md); see [Evaluator guide](../qa-independent/EVALUATOR_GUIDE.md). Do not interpret unchecked historical items below as current test failures.
- [ ] Git repo clean, third-party notices, no secrets/private statements.
- [ ] Working React SPA/Hono Worker/browser parser, tested Wrangler setup and D1 migrations, ER/architecture diagrams and OpenAPI.
- [ ] Mixed CSV/XLS/XLSX/PDF synthetic inputs, normalized output, manifest/golden metrics.
- [ ] Fourth layout via isolated mapping/adapter; preview/errors/raw source/audit.
- [ ] Re-upload/overlap/genuine equal purchases/card bill/transfers/refund/reversal/undo.
- [ ] Category rules and bulk edits, approved totals/filters/merchant/account/payment/month/category, review count/value, drilldown/export.
- [ ] Actual test results, extraction/classification/reconciliation metrics, supported fixtures and limitations (browser extraction/server validation boundary, measured file caps, no independent server re-extraction).
- [ ] Security/privacy, AI model/provider/paid API disclosures, dependency and license review.
- [ ] Responsive screenshots, keyboard/accessibility verification.
- [ ] Dedicated Free Worker/D1 URL, verified auth, synthetic remote smoke, measured CPU/row quota; no paid subscriptions.
- [ ] Optional 3–5 minute demo import -> review -> reconcile -> explain -> export -> retry.
Evidence map: parsing 20% fixture accuracy; normalization 15% schema/exact money/provenance; categorization 15% rule/holdout; analytics 15% golden totals/filter/export; reconciliation 15% idempotency/false merge/settlement/undo; API 10% OpenAPI/worker; UX 5% responsive/accessibility; quality/docs 5% runbook/tests/limitations. Do not invent score.
