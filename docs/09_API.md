# 09: Historical API planning reference

**Current contract:** See [31_CURRENT_API_AND_EVALUATION.md](31_CURRENT_API_AND_EVALUATION.md) and [openapi.current.json](../qa-independent/openapi.current.json) for the 52 implemented operations. The original planning material below contains obsolete paths and statuses; do not use it as the current API contract.
Stage 2 implements local document init/list/detail, chunk PUT/manifest/GET, finalize, raw staging/complete, raw preview and health endpoints. Source retrieval uses chunk manifest and verified browser assembly, not a separate /source endpoint. Init retries use workspace + expected hash, chunk retries compare digest, staging retries compare raw evidence. Preview currently uses offset pagination. Mutation header X-SmartSpend-Request required, origin checked when present; remote identity remains locked. Stage 3 actual endpoints are under /api/v1/ledger: GET/POST /accounts; GET/POST /documents/:id/mapping; POST /documents/:id/normalize (server selects up to 10 outstanding rows); GET /documents/:id/normalized (25 rows/offset); POST /documents/:id/approve (one row, explicit type/reason, mapping version; identical retry returns original transaction); GET /transactions (50 rows/offset, approved only).

Local account creation accepts client UUID and explicit ownership confirmation. Remapping requires document revision and is blocked after approval. Balance mismatch/incomplete blocks approval; overlap guard defers same-account/signed-amount/date-window matches from other documents. Stage 4 implemented under /api/v1/reconciliation: GET /overlaps/:document/:raw, POST /overlaps, GET /transactions/:id/evidence, GET /anchors, GET /candidates/:id, POST /links, GET /history, GET /reversals/:document/:raw, POST /reversals, GET /gateway-payouts, GET /gateway-payouts/:id/components, POST /gateway-batches, GET /extended-history, POST /:scope/:id/undo (scope overlaps, links, reversals or gateway-batches), GET /totals. Client UUID is decision idempotency key; identical replay returns existing state, conflicting payload 409. Candidate lists capped at 20, history at 50 per type; explicit user evidence review. Stage 5 implemented under /api/v1/classification: GET /settings, GET /preview?offset=, POST /categories, POST /categories/:id/archive, POST /rules, POST /rules/:id/disable, POST /apply. Apply accepts command UUID, settings version, selected transaction IDs plus metadata and transaction revisions (1–10 rows), suggested/manual mode, explicit reason, and manual category/optional merchant. Suggestions recomputed on server, stale/ambiguous/manual-overwrite rejected atomically. Stage 6 implemented GET /api/v1/analytics/options, /summary and /transactions. Filters: currency (default INR), from/to ISO dates inclusive, account UUID, category ID, economic type, payment method, q (description/merchant), dimension (month/category/merchant/account/payment). Summary and contributors use the same scoped allocation view, atomic version/data reads, currency-separated decimal strings. Transaction pages 50 rows with offset and expected version; mismatch returns 409 STALE_SNAPSHOT. Exports generated in browser from version-checked pages. Stage 6B implements GET /api/v1/review/queue?offset= (25 unresolved latest-mapping rows), GET /review/transactions/:id (approved transaction and up to 50 audit events), POST /review/transactions/:id/correct (command UUID, expected economic revision, date, description, signed decimal amount, type, paymentMethod, reason), POST /review/sources/correct (command UUID, documentId, rawId, version, date, description, signed decimal amount, type, reason).

Source corrections require unavailable balance evidence, no existing source link and no unresolved cross-document overlap; approved corrections preserve original narration, and linked/balance-sensitive changes are blocked. Replays checked by command ID, conflict 409. Readiness requires current schema objects and local workspace. Remaining planned contracts below are not currently implemented.

Base /api/v1; JSON except binary chunks. UUID, ISO DATE, UTC timestamps, money decimal string with currency. Page default 50 max 200; stable date DESC/id DESC cursor. Workspace derived server-side from signed Cloudflare Access application token in configured access mode; explicit local loopback mode uses local-demo. Remote mode is locked by default; GET /health/ready returns mode:access only for verified remote workspace. Exact Origin and X-SmartSpend-Request required on remote mutations.

See 30. Mutations use revision, Idempotency-Key for upload/commit/bulk, same key different body 409. Error {code,message,field_errors,correlation_id}; no sensitive traces.
| Method path | Behavior |
|---|---|
| POST /documents | JSON init/reserve bytes, MIME, name, expected hash |
| PUT /documents/{id}/chunks/{ordinal} | binary <=128 KiB, hash/length, idempotent |
| POST /documents/{id}/finalize | complete original digest, duplicate_of or ready |
| GET /documents/{id}/chunks | authorized manifest/missing ordinals |
| GET /documents/{id}/chunks/{ordinal} | authorized binary chunk |
| POST /documents/{id}/staging | bounded raw rows, generation and locator keys |
| POST /documents/{id}/staging/complete | validate counts, mark preview ready |
| GET /documents, /documents/{id} | filter/status/metadata/coverage |
| GET /documents/{id}/source | authorized manifest, browser assembles and verifies original |
| GET /jobs/{id} | attempt/stage/count/error |
| POST /documents/{id}/mapping | profile + revision; new generation |
| PDF unlock | browser-only interaction; no password API |
| POST /documents/{id}/retry | safe idempotent retry |
| GET /documents/{id}/preview | staged rows/locators/issues/generation |
| PATCH /staged/{id} | corrections/reason/revision |
| POST /documents/{id}/commit | generation, selected IDs/revisions; one bounded subset atomic, report blocked; larger selection resumable batches |
| GET /transactions | from/to/account/category/type/payment/currency/merchant/search/status/cursor |
| GET /transactions/{id} | effective/raw sources, audit |
| PATCH /transactions/{id} | allowed fields/reason/revision, revalidate |
| POST /transactions/bulk-category | selected IDs/revisions or filter snapshot; preview/confirm |
| GET/POST /accounts, /categories, /rules | list/create; PATCH ID |
| POST /rules/{id}/preview, /apply | match preview then explicit apply |
| GET /reviews | type/severity/status |
| POST /reviews/{id}/resolve | decision/reason/revision |
| GET /reconciliation | evidence/status |
| POST /reconciliation/{id}/confirm, /reject, /undo | revision/decision atomic/audit |
| GET /analytics/overview | shared filters, currency metrics, ledger_version |
| GET /analytics/breakdown | dimension month/category/merchant/account/payment |
| GET /analytics/contributors | metric + dimension + ledger_version + filters |
| GET /exports/transactions | paginated exact rows/scope/version; browser worker creates CSV/XLSX |
| GET /health/live, /health/ready | process and DB/storage |

Transaction example: transaction_id UUID, transaction_date 2026-11-15, description UPI-SWIGGY, merchant Swiggy, amount "-840.00", currency INR, transaction_type purchase, category Food & Dining, payment_method UPI, account_name HDFC •1234, reference_number masked, source_document ID/sheet/row, confidence_score nullable, review_status approved, revision 1. Multiple source links supported. Separate confidence reasons.
200/201/202 success; 400 bad command, 401/403 auth, 404 scoped missing, 409 conflict/stale, 413 size, 415 format, 422 invalid, 429 rate, 503 unavailable. Snapshot or stale version refresh. Generate OpenAPI when implemented. Parameterized filters and bounded exports. Initial mutation <=10 rows and <=40 statements/request, <=100 bind parameters/statement; reduce after measured CPU. Hard 50 D1 queries and 10 ms HTTP CPU. Revision assertion and idempotency replay atomic. Quota errors explicit; no aggressive retries. Unknown commit outcome resolve through idempotency/status. API 404 JSON never SPA fallback.
