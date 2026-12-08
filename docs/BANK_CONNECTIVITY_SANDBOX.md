# Bank connectivity: Setu Account Aggregator sandbox

## Scope and release status

SmartSpend now includes a local, operator-run sandbox connector for consented **synthetic INR deposit transactions**. It is not a live bank connection, hosted API, background sync, payment feature or simulated production success. It preserves the existing statement import and review model by producing one explicitly labeled CSV source per delivered linked account. The user manually imports those files into an appropriate account and verifies the mapping and economic transaction type before approval.

No provider credentials were present in the local environment. The real Setu sandbox request/consent/session flow is not yet verified. Production connectivity is unavailable until an eligible regulated FIU or appropriate regulated partner and provider onboarding are in place. No paid plans, registrations or real financial data were used during implementation. The original assignment does not require live bank connectivity.

## Setup

1. Visit [Setu Bridge](https://bridge.setu.co/) and follow the [AA Gateway quickstart](https://docs.setu.co/data/account-aggregator/quickstart) for a TEST Account Aggregator Data product. Check the applicable sandbox terms and pricing before proceeding. Do not submit a live product, paid onboarding or KYC for this synthetic assignment without a separate decision.
2. Configure a one-time DEPOSIT consent in STORE mode, transaction and summary scope only, the exact date range and a short expiry, using the official sandbox configuration. Keep auto-fetch disabled. Follow Setu's instructions for a test VUA and synthetic FIPs. Use a legitimate authorized test identity; never enter personal bank login credentials or real account data.
3. Obtain a sandbox bearer token using the provider's documented test authentication method (the official Postman collection or OAuth token flow if enabled for the TEST product). See [Setu OAuth documentation](https://docs.setu.co/dev-tools/bridge/v1/org-settings/api-keys/oauth). Do not confuse a production key or client secret with a sandbox bearer token.
4. Run from the project in Windows PowerShell:

    ```powershell
    .\scripts\run-setu-bank-sandbox.ps1
    ```

    Provide the test product ID and bearer token only in the local prompts; the token input is masked and removed from process environment after use. The Node connector uses the fixed sandbox host, blocks redirects and never stores provider credentials.
5. Enter the authorized test VUA and a date range of up to 93 days. Open the returned Setu consent URL yourself, review the requested scope and approve only the sandbox accounts. Enter CHECK to verify status, then FETCH to explicitly request the one-time data session. Recheck completed data as instructed. No bank OTP is requested or collected by SmartSpend.
6. When a complete response passes validation, CSV files appear in a new `release/setu-sandbox-*` directory. The account filenames use hashed provider/account references; files contain only transaction date, narration, signed amount, provider transaction reference, sandbox origin and INR currency. Provider profile data and raw account identifiers are omitted. Import each file in Documents, map the matching synthetic INR statement account and review it before approval. Do not treat credits as automatically earned income.
7. Use REVOKE to request consent revocation and verify the result. If the process fails, expires or stops early, manage the consent directly from the provider's AA portal. Do not assume a local cancellation revoked remote consent. Remove the local generated synthetic CSVs when no longer needed.

## Safety boundaries

- Fixed sandbox origin and versioned routes; no production base URL override.
- Requires active/approved, unexpired consent, one-time deposit and transactions/summary scope, exact matching dates; scope and identity checks before session creation and data retrieval.
- One session attempt per run; no automatic POST retries, no automatic background fetch; a lost response requires review rather than issuing another session blindly.
- Partial, expired and failed sessions are not exported. Reject unknown or real financial institution IDs, invalid currency/amount/direction, duplicate transaction IDs, out-of-scope timestamps, unsupported payloads and formula-like narration.
- Explicit range/row/response-size bounds; separate account CSV files; credits and debits are preserved with exact INR decimal precision.
- Output is synthetic, browser import remains user reviewed. No raw identity documents, provider profile objects, bank passwords, OAuth secrets or tokens in source or Git. No automatic financial database mutations.
- The sandbox adapter deliberately does not expose provider credentials or consent IDs through an HTTP API or use public demo persistence.

## Production implementation prerequisites

Sahamati defines FIU eligibility and technical onboarding; an individual assignment app should not claim direct live AA access. A regulated partner and written permission for the actual purpose, data fields, retention, consent revocation and storage model are necessary. The hosted integration would require server-managed credentials, workspace-owned consent/session records, authenticated provider notifications, idempotent synchronization, tested revocation/deletion policies, verified financial source provenance and actual user isolation testing. Review costs before activating any live fetch.

Do not route real accounts through the sandbox tool.

References: [Sahamati FIU eligibility and onboarding](https://sahamati.org.in/financial-information-user-fiu/), [Setu consent flow](https://docs.setu.co/data/account-aggregator/api-integration/consent-flow), [Setu data flow](https://docs.setu.co/data/account-aggregator/api-integration/data-apis), [Setu go-live requirements](https://docs.setu.co/data/account-aggregator/licenses-and-go-live/go-live).

## Verification

```powershell
node --test scripts/test-setu-bank-sandbox.mjs
```

Six local Node tests passed: authorized scope/session/export/revoke; denied and expired consent; unsafe redirect and invalid range; partial/mismatched sessions; malformed and non-synthetic financial payloads; missing credentials. Provider calls were intercepted by fixtures; no provider consent, account, OTP, or financial data was actually fetched. Sandbox credentials, actual provider contract acceptance and the live hosted integration are still required. OCR is independently handled and unchanged by this work.
