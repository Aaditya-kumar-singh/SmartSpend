# Source-only archive of the reviewed commit; does not modify source or deploy.
param([string]$RevisionName='r3')
$ErrorActionPreference='Stop'
if($RevisionName -notmatch '^r[0-9]+$'){throw 'Expected revision name r<number>'}
if((Get-Location).Path -ne (Split-Path -Parent $PSScriptRoot)){throw 'Run from SmartSpend project root'}
$head=(& git rev-parse HEAD).Trim()
if($LASTEXITCODE -ne 0 -or $head -notmatch '^[a-f0-9]{40}$'){throw 'Invalid HEAD'}
if(@(& git status --porcelain --untracked-files=no).Count){throw 'Commit reviewed tracked changes first'}
$tree=@(& git ls-tree -r --full-tree $head)
if($LASTEXITCODE -ne 0){throw 'Cannot read committed tree'}
$expected=@{}
foreach($row in $tree){
 if($row -notmatch '^100(?:644|755) blob ([a-f0-9]{40})\t(.+)$'){throw 'Unexpected nonregular Git entry'}
 $blob=$Matches[1];$p=$Matches[2]
 if($p -match '(?i)(^|/)(node_modules|dist|\.wrangler|\.git|private|secrets?|recovery|release|\.mcp-backups|\.vite[^/]*|browser-evidence|test-results|playwright-report)(/|$)|\.(sqlite[^/]*|pem|key|pfx|p12|jks|log|zip)$' -or ($p -match '(^|/)(\.env|\.dev\.vars)' -and $p -notmatch '\.example$')){throw "Blocked path: $p"}
 $expected[$p]=$blob
}
New-Item -ItemType Directory -Force -Path release|Out-Null
$name="smartspend-submission-2026-12-07-$RevisionName"
$zip=Join-Path (Get-Location).Path "release/$name.zip"
$manifest=Join-Path (Get-Location).Path "release/$name.manifest.json"
if((Test-Path $zip) -or (Test-Path $manifest)){throw 'Output already exists; do not overwrite'}
& git -c core.autocrlf=false archive --format=zip --output=$zip $head
if($LASTEXITCODE -ne 0){throw 'Archive failed'}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive=[IO.Compression.ZipFile]::OpenRead($zip)
$rows=[Collections.Generic.List[object]]::new()
$seen=@{}
try{
 foreach($entry in $archive.Entries){
  if($entry.FullName.EndsWith('/')){continue}
  $p=$entry.FullName
  if(-not $expected.ContainsKey($p) -or $seen.ContainsKey($p)){throw "Unexpected archive entry: $p"}
  if($entry.Length -gt 16777216){throw "File exceeds verification bound: $p"}
  $stream=$entry.Open();$ms=[IO.MemoryStream]::new()
  try{$stream.CopyTo($ms);$bytes=$ms.ToArray()}finally{$stream.Dispose();$ms.Dispose()}
  $prefix=[Text.Encoding]::ASCII.GetBytes("blob $($bytes.Length)`0")
  $sha1=[Security.Cryptography.SHA1]::Create();$sha256=[Security.Cryptography.SHA256]::Create()
  try{
   [void]$sha1.TransformBlock($prefix,0,$prefix.Length,$prefix,0)
   [void]$sha1.TransformFinalBlock($bytes,0,$bytes.Length)
   $blob=([BitConverter]::ToString($sha1.Hash)).Replace('-','').ToLowerInvariant()
   $digest=([BitConverter]::ToString($sha256.ComputeHash($bytes))).Replace('-','').ToLowerInvariant()
  }finally{$sha1.Dispose();$sha256.Dispose()}
  if($blob -ne $expected[$p]){throw "Git blob mismatch: $p"}
  if($p -notmatch '\.(pdf|xls|xlsx)$'){
   $t=[Text.Encoding]::UTF8.GetString($bytes)
   if($t -match 'GOCSPX-[A-Za-z0-9_-]{15,}|sb_secret_[A-Za-z0-9_-]{15,}|-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----|\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b|\b(?:AKIA|ASIA)[0-9A-Z]{16}\b|\bAIza[A-Za-z0-9_-]{35}\b|\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{15,}\b'){throw "Potential secret: $p"}
  }elseif($p -notmatch '^(samples|qa-independent/dataset)/(input|negative)/'){throw "Unreviewed binary document: $p"}
  $seen[$p]=$true
  $rows.Add([pscustomobject]@{path=$p;bytes=$bytes.Length;sha256=$digest;gitBlob=$blob})
 }
 if($seen.Count -ne $expected.Count){throw 'Missing committed entries'}
}finally{$archive.Dispose()}
$report=[pscustomobject]@{commit=$head;archive=[IO.Path]::GetFileName($zip);archiveSHA256=(Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant();archiveBytes=(Get-Item $zip).Length;verifiedFiles=$rows.Count;scope='Exact committed source bytes, synthetic fixtures, targeted credential/path scan; no clean-build or legal/security certification';files=@($rows.ToArray()|Sort-Object path)}
$report|ConvertTo-Json -Depth 6|Set-Content -LiteralPath $manifest -Encoding UTF8
[pscustomobject]@{commit=$head;archive=$zip;manifest=$manifest;archiveSHA256=$report.archiveSHA256;archiveBytes=$report.archiveBytes;verifiedFiles=$report.verifiedFiles}|ConvertTo-Json -Compress
