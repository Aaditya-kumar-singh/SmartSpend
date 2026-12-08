# 01: Research and evidence
Research was reviewed on 5 December 2026. The nine-page assignment defines the requirements. These references explain the design choices; implementation evidence is recorded separately.

| Source | Decision |
|---|---|
| [Actual Budget imports](https://actualbudget.org/docs/transactions/importing/) and [transfers](https://actualbudget.org/docs/transactions/transfers/) | Account-aware matching, preserve both transfer legs |
| [Actual Budget payees](https://actualbudget.org/docs/transactions/payees/) | User-approved reusable merchant rules |
| [Firefly III importer](https://github.com/firefly-iii/data-importer) and [mapping schema](https://github.com/firefly-iii/data-importer/blob/main/resources/schemas/v3.json) | Versioned mappings and independent import layer |
| [ReBIT deposit schema](https://specifications.rebit.org.in/api_schema/account_aggregator/documentation/deposit_v2.0.0.html) | Indian transaction reference, direction, dates, balance and mode; no live integration |
| [Stripe payout reconciliation](https://docs.stripe.com/reports/payout-reconciliation) | Group settlements with underlying components |
| [PDF.js](https://mozilla.github.io/pdf.js/getting_started/) | Browser text/coordinates; layout adapters |
| [SheetJS CE](https://docs.sheetjs.com/docs/getting-started/installation/) / [Papa Parse](https://www.papaparse.com/docs) | Browser XLS/XLSX and CSV |
| [D1 binding API](https://developers.cloudflare.com/d1/worker-api/) | Checked INTEGER minor units, exact decimal strings |
| [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/) | Atomic commands and revision assertions |
| [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) / [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) | 10 ms free HTTP CPU, bounded API batches |
| [React/Vite](https://developers.cloudflare.com/workers/framework-guides/web-apps/react/) | Single same-origin deployment |
| [Access JWT](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) | Verified identity |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | AA target, keyboard/reflow/contrast |
| [OWASP uploads](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) and [AI injection](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html) | Untrusted files/prompts, isolation, bounded processing |
| [fast-check](https://fast-check.dev/) | TypeScript property tests |
| [Frankfurter](https://frankfurter.dev/v1/) and [Razorpay IFSC](https://github.com/razorpay/ifsc) | Optional cached enrichments |
| [Public APIs](https://github.com/public-apis/public-apis) | Discovery only; verify actual providers |
| [Jeevya](https://github.com/Aaditya-kumar-singh/jeevya) | Primary design tokens and finance patterns |
| [ExpenseTracker](https://github.com/mrfaiz0786/ExpenseTracker) | Secondary transaction/audit workflows |

React/Vite and Hono/D1 chosen for Free hosting. Browser extraction, server validation and bounded D1 storage (R2 disabled). No independent server PDF re-extraction; disclose boundary. No fully AI-driven numeric inference. Prior source inspection found MIT files with Expo notices in UI repositories; verify coverage and assets before reuse, preserve notices. No real bank statements supplied. Use synthetic fixtures, do not claim universal bank support, benchmark scores or integrations before testing. Verify dependency versions/license before install.
