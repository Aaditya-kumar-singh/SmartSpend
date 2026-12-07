// Verify the actual submission sample pack, without running the app or mutating any database.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=path.resolve(import.meta.dirname,'..'), samples=path.join(root,'samples'), expected=path.join(samples,'expected');
const read=n=>JSON.parse(fs.readFileSync(path.join(expected,n),'utf8'));
const manifest=read('manifest.json'), ledger=read('ledger.json'), metrics=read('metrics_by_currency.json'), verification=read('verification.json'), recon=read('reconciliation.json');
const hash=b=>createHash('sha256').update(b).digest('hex');
const checks=[];function check(name,fn){try{fn();checks.push({name,pass:true})}catch(e){checks.push({name,pass:false,detail:e.message})}}
for(const f of manifest.files)check('Manifest bytes/hash/chunks: '+f.path,()=>{
 const p=path.resolve(samples,f.path);assert.ok(p.startsWith(samples+path.sep));const b=fs.readFileSync(p);assert.equal(b.length,f.bytes);assert.equal(hash(b),f.sha256);
 const chunks=[];for(let i=0;i<b.length;i+=131072)chunks.push(hash(b.subarray(i,i+131072)));assert.deepEqual(chunks,f.chunks);
});
check('Seven positive files, four negative files',()=>{assert.equal(manifest.files.filter(f=>f.path.startsWith('input/')).length,7);assert.equal(manifest.files.filter(f=>f.path.startsWith('negative/')).length,4)});
const byId=new Map(ledger.map(r=>[r.id,r]));
check('219 unique golden IDs, 218 approved, one pending',()=>{assert.equal(ledger.length,219);assert.equal(byId.size,219);assert.equal(ledger.filter(r=>r.status==='approved').length,218);assert.equal(ledger.filter(r=>r.status==='pending').length,1)});
check('246 manifest rows, 229 candidates, 17 metadata, 10 overlap candidates',()=>{assert.equal(manifest.rows.length,246);assert.equal(manifest.rows.filter(r=>r.disposition==='candidate').length,229);assert.equal(manifest.rows.filter(r=>r.disposition==='metadata').length,17);assert.equal(manifest.rows.filter(r=>r.duplicate).length,10)});
check('Every candidate references a known golden ID',()=>{for(const r of manifest.rows.filter(r=>r.disposition==='candidate'))assert.ok(byId.has(r.canonicalId),r.canonicalId)});
check('Reconciliation fixture references known IDs',()=>{for(const r of recon)for(const id of [r.original,r.counterpart,r.payout,...(r.ids??[]),...(r.components??[])].filter(Boolean))assert.ok(byId.has(id),id)});
check('Per-currency counts, pending magnitude and net arithmetic',()=>{for(const [currency,m] of Object.entries(metrics)){const rows=ledger.filter(r=>r.currency===currency);assert.equal(rows.length,m.canonical);assert.equal(rows.filter(r=>r.status==='approved').length,m.approved);assert.equal(rows.filter(r=>r.status==='pending').length,m.pending);assert.equal(rows.filter(r=>r.status==='pending').reduce((n,r)=>n+(BigInt(r.minor)<0n?-BigInt(r.minor):BigInt(r.minor)),0n),BigInt(m.pendingAbs));assert.equal(BigInt(m.gross)-BigInt(m.refunds)-BigInt(m.reversals),BigInt(m.netExpense));}});
check('Parser verification metrics agree with expected metrics',()=>assert.deepEqual(verification.metrics,metrics));
for(const name of ['manifest.json','ledger.json','metrics_by_currency.json','reconciliation.json','balances.json','verification.json'])check('Expected fixture matches independent pack: '+name,()=>assert.equal(hash(fs.readFileSync(path.join(expected,name))),hash(fs.readFileSync(path.join(root,'qa-independent','dataset','expected',name)))));
const result={scope:'Fixture integrity and internal consistency only; no parser, API, browser or hosted test executed',pass:checks.filter(c=>c.pass).length,total:checks.length,checks,accounts:manifest.accounts,configs:manifest.configs,metrics};
fs.writeFileSync(path.join(import.meta.dirname,'submission-pack-verification.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));if(checks.some(c=>!c.pass))process.exitCode=1;
