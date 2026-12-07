# 13 — Security and privacy
References: [OWASP upload](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html), [prompt injection](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html), [CSV injection](https://owasp.org/www-community/attacks/CSV_Injection).
| Threat | Control |
|---|---|
| Spoofed/malicious upload | Extension+magic/container checks, bounded chunk reservation, opaque IDs, verified hashes |
| PDF/XML/ZIP bomb | Browser Web Worker termination, time/page/row/expansion limits, no macro/formula execution; not a security sandbox guarantee |
| Traversal/XSS | Opaque private keys, safe download, escape narration/filenames |
| Unauthorized file | Loopback local; verified Access JWT or app session, scoped IDs, private D1 chunks, no static public uploads |
| Money corruption | Exact integer minor units, constraints, staging, revisions, atomic audit |
| CSV formula injection | Escape untrusted text and controls; explicit text XLSX |
| AI injection/privacy | Off by default, consent/redaction, schema allowlist, no financial mutation |
| Secrets/logs | Server env only, mask account/ref, no passwords/raw data logs |
| Replay/race | Hash, idempotency, generation/revision, atomic assertions, unique source links |

Stage 7A implements signed Access application token verification, exact remote origin, explicit evaluator allowlist, two isolated remote workspaces plus local demo, request-scoped SQL and audit actor, required mutation Origin/CSRF header. Failed signing-key refreshes now have a 60-second per-issuer cooldown in the current Worker isolate; valid fresh cached keys remain usable, expired keys fail closed. This is not a distributed rate limiter. All remote access remains locked in checked-in config. See 30 for 21 passing isolated security checks and live gates. Local demo synthetic data, bind 127.0.0.1. Remote requires TLS, verified identity, authorization every ID, CSRF/origin validation, same-origin API, rate limits, secure cookies, backup/restore. Static assets may lack ctx.access; verify signed Cf-Access-Jwt-Assertion using trusted issuer/audience/expiry/JWKS or verified app session, never trust email header or client workspace. Check alternate/preview URL bypass; fail closed. Not production compliant by default. Avoid PAN/full card numbers. Protect provider backups; no app-level encryption claim until implemented. Password ephemeral browser memory only; unsupported encrypted XLS explicit. Retention: retain source for audit while ledger exists, explicit deletion impact; if source-only deletion show missing provenance; cascade or redacted history policy defined before production; no promise immutable forever. Backup expiry. No external full statement/AI/OCR without consent. Dependency pin/scan, license and secret scan. Test malformed files, limits, traversal, formula variants, cross-workspace, injection, redacted logs and races.
