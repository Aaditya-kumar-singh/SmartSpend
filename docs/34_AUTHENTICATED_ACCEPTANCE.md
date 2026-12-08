# 34: Authenticated production acceptance
2026-12-07. Current main pilot: https://smartspend-qa-261206.kumaraaditya324.workers.dev. Separate public evaluator remains unchanged. Use synthetic statements only.

## Completed in this pass
- Live auth entry checks 6/6 passed; anonymous/forged bearer denial, origin protection, desktop/mobile forms, evaluator unchanged.
- Live preflight confirmed anonymous readiness401/supabase, Google and email providers enabled, signup enabled. No session or financial writes in preflight.
- Current API contract 51 operations/46 paths, 140 financial synthetic requests and 116 additional auth response checks; all 62 success statuses observed. Provider transport mocked for auth validation. Structural validation passed, not full OpenAPI conformance.
- All15 migrations introspected:31 tables,45 FK groups,2 views,15 named indexes,72 triggers, integrity ok, zero FK violations; eight rendered SVGs verified in Chrome. 
- Prepared a dedicated authenticated financial runner using the same seven fictional fixtures and actual parser, financial routes and export worker, with two separate verified sessions. Runner syntax and live read-only preflight passed. The complete authenticated runner has not been executed with real test credentials.

## Required next step — disposable QA identities
Create two new confirmed password-based **test-only** users in the SmartSpend Supabase project (Authentication > Users, supported admin create-user action). Use unique addresses of the form:
- smartspend-qa-a-<unique-suffix>@example.test
- smartspend-qa-b-<unique-suffix>@example.test

Choose different strong passwords, at least 12 characters. The reserved example.test domain is only for administrator-created fictional QA users; do not send verification mail to it or disable normal signup email verification. Supabase's documented server-side Auth Admin createUser API supports email_confirm for controlled test identities: https://supabase.com/docs/reference/javascript/auth-admin-createuser. If the dashboard does not offer create-user, use the documented admin API from a trusted owner-controlled server. Never share a secret key or password in chat, commit credentials, modify auth.users directly, or use an existing real account. This project currently allows ten workspaces; test accounts will consume up to two additional slots and preserve their synthetic evidence. No real identities or existing workspaces may be reset or deleted.

## Run
From the project root:
```powershell
node qa-independent/verify-hosted-authenticated-workflow.mjs --preflight
.\scripts\run-hosted-authenticated-qa.ps1
```
The PowerShell wrapper prompts for passwords securely on the local machine and passes credentials only to its child process. The Node runner verifies both authenticated workspaces are empty, checks exact main origin and configured project, requires explicit synthetic-only approval, never saves sessions, refuses any prior run state, and uses real verified password sessions.

It executes the seven-file import, normalization, approval, reconciliation, reviewed classification, golden INR/USD totals, CSV/XLSX serialization and separate identity denial checks at two points. Evidence and checkpoints are under ignored release/. A partial failure must be inspected; do not delete state and replay writes automatically.

Tests retain synthetic financial records in the disposable test workspace; no automatic cleanup of protected approved evidence. Password sessions do not verify Google callback or email delivery. Revoke/delete disposable accounts only after separate owner-approved cleanup and retention review.

## Evidence boundary
A successful login and full signed-in workflow with two real test identities remain pending. The connected tools expose no supported Auth Admin create-user action. No password, session, service key or actual private financial content was accessed. No application/deployment or cloud database changes in this pass.
