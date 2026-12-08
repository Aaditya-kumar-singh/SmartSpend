# Dependency and GitHub release verification: 2026-12-07

This dated report records the scope and results of the original investigation. For the latest verification and remaining work, see the [current release](../../docs/43_SUBMISSION_RELEASE.md).

Private repository https://github.com/Aaditya-kumar-singh/SmartSpend created through authenticated GitHub CLI, initial 210-file commit 491144a70ec423e83a904c7c72b486d0081fdcb1 pushed and remote SHA verified. No untracked data, secrets, runtime DB or backups pushed. No evaluator access granted; owner must invite evaluator. Existing deployment unaffected.
Clean extraction of verified r1 ZIP: first online ci returned ETARGET for source-map-js@1.3.0; official registry later returned exact version; fresh prefer-online ci printed 190 packages added then connector killed process before exit. Independent npm ls --all exit0, 23 top-level dependencies, no problems, unchanged lock, 91/91 unit tests, 13/13 schema, typecheck and Vite build exit0.

All installed 196 lock entries match pinned versions. Verified official exact-version dist metadata for all 183 missing entries (5 runtime); generated candidate adds only resolved URLs and SHA512 integrity, no version/dependency-edge changes. Second isolated clean ci offline printed 190 packages added but connector timeout before exit. npm ls exit0, 91/91 units, typecheck passed, Vite printed both environments built; command timed out before exit, all 10 Worker/client output artifacts SHA256-identical to the successful original clean build. Applied repaired lockfile to project; audit --json exit0, 0 reported vulnerabilities over307 locked entries both before and after repair. Audit is known-advisory coverage only, not security certification.

No package version changed, lifecycle scripts disabled during installs.
License inventory all307 entries declared license, 196 installed exact,10 installed non-dev; 16 installed lack root-level standalone notice (15 dev, one optional Windows canvas). THIRD_PARTY_NOTICES.md contains captured runtime notices, Unicode license separate. MPL/LGPL and other optional/native dependency metadata recorded. Source distribution excludes binaries; nested bundled assets, other platforms and legal compliance not certified.

No new third-party code beyond existing pinned install. Source docs/evidence update only, no redeploy or database changes. Custom skill router unavailable.
