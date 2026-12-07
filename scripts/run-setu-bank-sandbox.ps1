# Local operator tool. Never put provider credentials into source, screenshots or chat.
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
 if ((Read-Host 'Type SANDBOX_ONLY to use only Setu synthetic bank data') -cne 'SANDBOX_ONLY') { throw 'Cancelled' }
 $product = Read-Host 'Setu TEST product instance ID'
 $secure = Read-Host 'Setu sandbox bearer access token' -AsSecureString
 $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
 try {
  $env:SETU_SANDBOX_ACCESS_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  $env:SETU_SANDBOX_PRODUCT_ID = $product
  node scripts/setu-bank-sandbox.mjs --sandbox-only
  if ($LASTEXITCODE -ne 0) { throw 'Sandbox connector did not complete. Check the provider consent portal before retrying.' }
 } finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  Remove-Item Env:SETU_SANDBOX_ACCESS_TOKEN,Env:SETU_SANDBOX_PRODUCT_ID -ErrorAction SilentlyContinue
 }
} finally { Pop-Location }
