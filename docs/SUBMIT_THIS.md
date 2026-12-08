# SmartSpend: submission handoff
Engineering hiring assignment: Payment & Credit Card Statement Analyzer. Date: 8 December 2026.

## Share these links
- Source and setup: https://github.com/Aaditya-kumar-singh/SmartSpend
- Public populated evaluator (no login): https://smartspend-e2e-261206.kumaraaditya324.workers.dev/#analytics
- Main authenticated application: https://smartspend-qa-261206.kumaraaditya324.workers.dev/#documents
- [Demo recording (MP4)](https://drive.google.com/file/d/1xnnQVSyjlwc5gFp5eWXEKFqcb0MxSTAK/view?usp=sharing)
- [Current release evidence](43_SUBMISSION_RELEASE.md), [assignment crosswalk](33_ASSIGNMENT_STATUS.md), [API contract](../qa-independent/openapi.current.json), [architecture and database diagrams](../qa-independent/diagrams/README.md), [evaluator guide](../qa-independent/EVALUATOR_GUIDE.md).
- [Seven sample inputs](../samples/input) and [normalized expected outputs](../samples/expected).

The populated demo is the easiest place to begin: it needs no login and already contains reviewed sample statements. Please keep that shared dataset unchanged. To try imports, corrections and approvals, use an isolated local checkout or an authorized synthetic account in the authenticated application. The latter requires a verified account and has limited capacity.

## What to demonstrate
1. Overview and page guides, import a fictional statement, compare original PDF and raw rows.
2. Highlighted header/column suggestions, use suggested balances and order, preview then normalize. Explain why the correct bank/card type and chronological order matter. Show balance discrepancies and repair an incorrect mapping without re-uploading.
3. Review suggested economic types; choose and explicitly confirm selected rows. Explain why unresolved balances or duplicates block approval. Show the discard confirmation and cancel, without deleting golden data.
4. In the populated evaluator, show INR 178 approved, income 60000.00, net expense 57210.76, and one pending 432.10. Switch to USD 40 approved, income 20000.00, net expense 7985.60. Do not sum unconverted currencies.
5. Show source evidence, duplicate/transfer/card payment/refund/reversal decisions, category rules, report filters and CSV/XLSX export. Explain that reviewed classifications are not a claimed automatic accuracy score.

A written demo walkthrough and the candidate-provided [Demo recording (MP4)](https://drive.google.com/file/d/1xnnQVSyjlwc5gFp5eWXEKFqcb0MxSTAK/view?usp=sharing) are available. Drive metadata confirms the file is Smart_Assignment_Video.mp4; playback, contents and anonymous access have not been independently verified.

## Technology and costs
React/Vite/TypeScript, Hono on Cloudflare Workers and D1 SQLite; Supabase Auth for main, PDF.js/Papa Parse/SheetJS, local Tesseract.js 7.0.0 English OCR. Optional reference FX uses Frankfurter when requested; no paid API or LLM required. Setu sandbox operator tool is not live banking; provider verification/onboarding pending. See [notices](../THIRD_PARTY_NOTICES.md) and [limitations](43_SUBMISSION_RELEASE.md).

## Copy-ready submission message
Hello,

Please find my SmartSpend engineering assignment submission below.

GitHub repository and setup: https://github.com/Aaditya-kumar-singh/SmartSpend
Populated demo: https://smartspend-e2e-261206.kumaraaditya324.workers.dev/#analytics
Authenticated application: https://smartspend-qa-261206.kumaraaditya324.workers.dev/
Demo video: https://drive.google.com/file/d/1xnnQVSyjlwc5gFp5eWXEKFqcb0MxSTAK/view?usp=sharing

The repository includes database migrations, architecture diagrams, API documentation, sample statements, normalized expected outputs, a written walkthrough and test evidence. The synthetic evaluation dataset contains 218 reviewed transactions and one unresolved record. I have documented the financial rules, limitations and remaining production-hardening work in the release notes.

Thank you for reviewing my submission.

Regards,
Aaditya Kumar

## Before sending
- Share the repository and populated evaluator links; no collaborator invitation is needed for the public repository.
- Optional: attach the current source-only ZIP and its manifest, or rely on Git as required.
- Verify the linked demo recording plays and can be opened by the evaluator without requesting access.
- Do not share credentials, personal statements or local database files.
- Send the submission message and links to the evaluator once the recording access has been checked.
