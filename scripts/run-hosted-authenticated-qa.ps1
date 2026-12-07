$ErrorActionPreference = 'Stop'
if ((Get-Location).Path -ne (Split-Path -Parent $PSScriptRoot)) { throw 'Run from SmartSpend project root.' }
if ((Test-Path 'release/hosted-auth-regression-state.json') -or (Test-Path 'release/hosted-auth-regression-evidence.json')) { throw 'A prior test exists. Review evidence before any further writes.' }
$consent = Read-Host 'Type SYNTHETIC_ONLY to test two new empty disposable QA accounts on the live main app'
if ($consent -cne 'SYNTHETIC_ONLY') { throw 'Cancelled.' }
$ea = Read-Host 'Test account A email (smartspend-qa-a-<suffix>@example.test)'
$eb = Read-Host 'Test account B email (smartspend-qa-b-<suffix>@example.test)'
if ($ea -cnotmatch '^smartspend-qa-a-[a-z0-9-]+@example\.test$' -or $eb -cnotmatch '^smartspend-qa-b-[a-z0-9-]+@example\.test$') { throw 'Disposable test accounts only.' }
$pa = Read-Host 'Test account A password' -AsSecureString
$pb = Read-Host 'Test account B password' -AsSecureString
try {
  $env:SMARTSPEND_QA_CONFIRM = 'SYNTHETIC_ONLY'
  $env:SMARTSPEND_QA_EMAIL_A = $ea
  $env:SMARTSPEND_QA_EMAIL_B = $eb
  $env:SMARTSPEND_QA_PASSWORD_A = [Net.NetworkCredential]::new('', $pa).Password
  $env:SMARTSPEND_QA_PASSWORD_B = [Net.NetworkCredential]::new('', $pb).Password
  & node qa-independent/verify-hosted-authenticated-workflow.mjs --run
  if ($LASTEXITCODE -ne 0) { throw 'Acceptance run failed; inspect synthetic checkpoint before any retry.' }
} finally {
  foreach ($name in @('SMARTSPEND_QA_CONFIRM','SMARTSPEND_QA_EMAIL_A','SMARTSPEND_QA_EMAIL_B','SMARTSPEND_QA_PASSWORD_A','SMARTSPEND_QA_PASSWORD_B')) { Remove-Item -LiteralPath "Env:$name" -ErrorAction SilentlyContinue }
  $pa.Dispose(); $pb.Dispose()
}
