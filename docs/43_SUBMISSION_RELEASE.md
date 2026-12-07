# 43 — Submission release and verification

Application baseline: [9a0284a](https://github.com/Aaditya-kumar-singh/SmartSpend/commit/9a0284ad086969bac45a5185d12e10b6ea8e2526). Documentation refresh: 2026-12-07/08 (IST). This is the current submission entry point; dated stage reports remain historical evidence.

## Deliverables

- [Public GitHub repository](https://github.com/Aaditya-kumar-singh/SmartSpend) and [professional README](../README.md).
- [Public populated synthetic evaluator](https://smartspend-e2e-261206.kumaraaditya324.workers.dev/#analytics) and [authenticated application](https://smartspend-qa-261206.kumaraaditya324.workers.dev).
- [Assignment crosswalk](33_ASSIGNMENT_STATUS.md), [evaluator guide](../qa-independent/EVALUATOR_GUIDE.md), [walkthrough](../qa-independent/FINAL_DEMO.md), [submission checklist](21_SUBMISSION.md).
- [API reference](../qa-independent/openapi.current.json), [technical diagrams](../qa-independent/diagrams/README.md), [sample statements](../samples/input), [expected outputs](../samples/expected), and [third-party notices](../THIRD_PARTY_NOTICES.md).

## Subsequent typography update (2026-12-08)
See [44_TYPOGRAPHY.md](44_TYPOGRAPHY.md) for global typography controls and the latest 92/92 isolated browser checks and 117/117 units. The application baseline and cloud evidence below refer to the earlier verified release.

## Current implementation and checks

| Gate | Evidence | Scope |
|---|---|---|
| TypeScript | Exit 0 | Latest local source |
| Vitest | 117/117; 11 files | Rerun during submission preparation |
| Chrome UI | 91/91; zero page errors, unexpected API routes or unhandled writes | Latest application revision; mocked auth/financial API, synthetic fixtures |
| SQLite schema | 13/13 | Rerun; local Node SQLite |
| Fixture integrity | 24/24 | Rerun; fixture hashes and golden arithmetic |
| Native Cloudflare build | GitHub check completed/success for 9a0284a | Individual cloud logs not inspected |
| Main public HTTP smoke | HTML 200; favicon 200 image/svg+xml; anonymous readiness 401; obsolete PDF module 404 text/plain | Read-only, no authenticated data |
| Public evaluator smoke | HTML 200; readiness 200 | Separate existing deployment, not necessarily same UI revision |

Earlier end-to-end synthetic evidence: 650 local API requests / 5 acceptance checks, and 462 hosted requests / 4 golden checks. Seven statements, 246 raw records (17 metadata), 10 overlapping candidates, 218 approved transactions, one pending; INR and USD totals match reviewed golden fixtures. Previous hosted financial, export and document checks were 15/15, 6/6 and 9/9 respectively. See the assignment status and dated QA reports for exact boundaries. No claim of a fresh real signed-in import or automatic classification accuracy.

## UI and account release

Ten routes; responsive workbench and mobile cards; source/correction/audit drawer; theme-aware sidebar particles; five palettes; keyboard navigation; profile display-name metadata, verified-email recovery and direct account-menu local sign-out. Original SVG login artwork and CSS ambient lighting remain active after the Unicorn export was reverted. Settings gear, branded SVG favicon and site-first tab titles are live in the current application build. Pro sidebar configuration is unfinished and intentionally excluded; no license or external renderer is required.

The parser module recovery prompts for reload and preserves verified originals for Resume. Static missing assets return 404 rather than HTML; OAuth callback remains explicitly routed. Original source files and existing financial records have not been changed during this documentation pass.

## Submission boundary

The mandatory feature set is implemented at the documented synthetic scope. The repository, setup, migration source, API description, fixtures and written demonstration are ready to share. Actual delivery to the evaluator is an owner action. No grade or unrestricted production certification is claimed.

Remaining independent acceptance: two disposable confirmed identities for real authenticated import-to-export and isolation; actual email recovery delivery and any required OAuth consent configuration; focused hosted bonus acceptance; formal OpenAPI validation, accessibility, maximum-load/concurrency/security/retention and remote recovery tests. These boundaries are separate from the original mandatory scope where authentication and the identified bonuses were optional. The public evaluator is shared and synthetic only. No paid services activated during this pass.

The Git repository is the required source deliverable. A supplementary archive, if generated, must be tied to the final committed tree, include only reviewed source and synthetic fixtures, and be accompanied by its external SHA-256 manifest. Existing historical archives are not the current revision.

## Reproduction

Follow the README setup on Node 24 with a fresh checkout. Run the unit, schema, fixture and isolated browser commands sequentially. Native Cloudflare Builds handles the hosted main; the root Wrangler config remains locked. Do not rebuild or redeploy unrelated projects, reset databases, commit secrets, or change the populated golden dataset.

Documentation review used the existing assignment crosswalk and recorded implementation evidence, not a newly opened copy of the original PDF. The custom skill router/registry was unavailable in the permitted LocalMCP project root. Direct source inspection, editorial revision, actual command results and live read-only checks were used.
