import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve(import.meta.dirname,'..'), clean=path.resolve(root,process.argv[2]??'release/clean-install-auth-exact-0e37549'),lock=JSON.parse(fs.readFileSync(path.join(clean,'package-lock.json'),'utf8')),results=[];
for(const [p,l] of Object.entries(lock.packages)){
 if(!p)continue;const folder=path.join(clean,p),present=fs.existsSync(path.join(folder,'package.json')),m=present?JSON.parse(fs.readFileSync(path.join(folder,'package.json'),'utf8')):null;
 const declared=typeof (m?.license??l.license)==='string'?(m?.license??l.license):null;
 const notices=present?fs.readdirSync(folder,{withFileTypes:true}).filter(e=>e.isFile()&&/^(?:licen[cs]e|copying|copyright|notice|third.party)(?:[._-]|$)/i.test(e.name)).map(e=>e.name):[];
 results.push({path:p,version:l.version,installed:present,versionMatch:present?m.version===l.version:null,dev:!!l.dev,optional:!!l.optional,license:declared,notices,resolved:!!l.resolved,integrity:!!l.integrity});
}
const installed=results.filter(r=>r.installed),runtime=installed.filter(r=>!r.dev),issues=results.filter(r=>!r.license||r.installed&&(!r.notices.length||!r.versionMatch)),counts=Object.fromEntries([...new Set(results.map(r=>r.license??'UNKNOWN'))].sort().map(l=>[l,results.filter(r=>(r.license??'UNKNOWN')===l).length]));
const noticeParts=['# SmartSpend third-party notices','Generated from exact installed runtime package license/notice files in the current clean-copy dependency tree. Optional packages not installed on this Windows machine are listed in the inventory; confirm their notices for other target platforms. This is a source-distribution inventory, not a legal opinion or complete bundled asset analysis.','Unicode case-fold data: see docs/UNICODE_LICENSE.txt.'];
for(const r of runtime){noticeParts.push('## '+r.path.replace(/^node_modules\//,'')+' '+r.version,'Declared license: '+(r.license??'Unknown'));for(const n of r.notices){const f=path.join(clean,r.path,n);if(fs.statSync(f).size<=500000)noticeParts.push('### '+n,fs.readFileSync(f,'utf8'));else noticeParts.push('Notice exceeds capture bound: '+n+' — manual review needed.');}}
fs.writeFileSync(path.join(root,'THIRD_PARTY_NOTICES.md'),noticeParts.join('\n\n').trimEnd()+'\n');
const evidence={scope:'All locked package metadata and installed Windows package root notice files; no license legal certification, nested bundled code/asset completeness or other-platform installation claim.',total:results.length,installed:installed.length,runtimeInstalled:runtime.length,counts,issues,results};
fs.writeFileSync(path.join(import.meta.dirname,'dependency-license-inventory.json'),JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify({total:results.length,installed:installed.length,runtimeInstalled:runtime.length,counts,issues:issues.map(({path,version,installed,dev,license,notices,versionMatch})=>({path,version,installed,dev,license,notices,versionMatch})),versionMismatch:installed.filter(r=>!r.versionMatch).length},null,2));
assert.equal(installed.filter(r=>!r.versionMatch).length,0);
assert.equal(results.filter(r=>!r.resolved||!r.integrity||!r.license).length,0);
assert.equal(runtime.some(r=>r.path==='node_modules/@supabase/auth-js'&&r.version==='2.120.0'&&r.license==='MIT'),true);
