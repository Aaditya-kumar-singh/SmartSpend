import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e}}});
const {default:app}=await import('../worker/index.ts');
const {parseCsv,parseExcel}=await import('../src/parsers/tabular.ts');
const {groupPdfPage}=await import('../src/parsers/pdf-layout.ts');
const {locatorKey}=await import('../shared/ingestion.ts');
const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
const migrations=readdirSync('migrations').filter(n=>/^\d{4}_.*\.sql$/.test(n)).sort();for(const n of migrations)db.exec(readFileSync('migrations/'+n,'utf8'));
const W='local-demo',all=(q,...a)=>db.prepare(q).all(...a),get=(q,...a)=>db.prepare(q).get(...a);
const root='qa-independent/dataset/',load=n=>JSON.parse(readFileSync(root+'expected/'+n));
const manifest=load('manifest.json'),gold=load('ledger.json'),expected=load('metrics_by_currency.json'),links=load('reconciliation.json');
const golden=new Map(gold.map(r=>[r.id,r])),ids=new Map(),rawIds=new Map(),accounts=new Map(),docs=[],checks=[],errors=[];let requests=0;
const bindVal=x=>x instanceof ArrayBuffer?new Uint8Array(x):x;
const D1={prepare(q){const make=a=>({q,a,all:async()=>({results:all(q,...a)}),first:async()=>get(q,...a)??null,run:async()=>({meta:{changes:Number(db.prepare(q).run(...a).changes)}})});return {...make([]),bind:(...a)=>make(a.map(bindVal))}},async batch(stmts){db.exec('BEGIN');try{const r=stmts.map(({q,a})=>/^\s*(SELECT|WITH)\b/i.test(q)?{results:all(q,...a)}:{meta:{changes:Number(db.prepare(q).run(...a).changes)}});db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}};
async function req(path,body,method=body===undefined?'GET':'POST',status=[200,201]){
 requests++;const headers={'X-SmartSpend-Request':'1'},init={method,headers};
 if(body!==undefined){if(body instanceof Uint8Array)init.body=body;else{headers['Content-Type']='application/json';init.body=JSON.stringify(body)}}
 const r=await app.request('http://localhost/api/v1'+path,init,{APP_MODE:'local',DB:D1});
 if(!status.includes(r.status))throw Error(path+' HTTP '+r.status+' '+await r.text());
 if(r.headers.get('content-type')?.includes('application/json'))return r.json();
 return new Uint8Array(await r.arrayBuffer());
}
const dec=n=>{const a=BigInt(n),v=a<0n?-a:a;return (a<0n?'-':'')+v/100n+'.'+String(v%100n).padStart(2,'0')};
const ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const hash=b=>createHash('sha256').update(b).digest('hex');
async function parse(b,format){if(format==='csv')return parseCsv(ab(b));if(format!=='pdf')return parseExcel(ab(b),format);const task=getDocument({data:new Uint8Array(b),useSystemFonts:false,disableFontFace:true}),doc=await task.promise,rows=[];try{for(let i=1;i<=doc.numPages;i++){const p=await doc.getPage(i);rows.push(...groupPdfPage((await p.getTextContent()).items.filter(x=>'str'in x),i));p.cleanup()}}finally{await task.destroy()}return rows}
async function collect(path,key){let offset=0,rows=[];do{const p=await req(path+(path.includes('?')?'&':'?')+'offset='+offset);rows.push(...p[key]);offset=p.next}while(offset!==null);return rows}
async function test(name,fn){try{await fn();checks.push({name,status:'PASS'})}catch(e){checks.push({name,status:'FAIL',detail:e.message});errors.push(e.message)}}
for(const a of manifest.accounts){const id=randomUUID();await req('/ledger/accounts',{id,name:a.id,institution:'Synthetic',type:a.kind,currency:a.currency,ownerConfirmed:true,maskedIdentifier:'0123'});accounts.set(a.id,id)}
for(const file of manifest.files.filter(f=>f.path.startsWith('input/'))){
 const filename=file.path.split('/').at(-1),bytes=readFileSync(root+file.path),format=filename.split('.').at(-1),config=manifest.configs[filename],parsed=await parse(bytes,format);
 assert.equal(hash(bytes),file.sha256);
 const payload={filename,size:bytes.length,format,sha256:file.sha256},init=await req('/documents',payload),id=init.document.id,path='/documents/'+id,l='/ledger/documents/'+id;
 for(let offset=0,i=0;offset<bytes.length;offset+=131072,i++){const chunk=bytes.subarray(offset,offset+131072);await req(path+'/chunks/'+i,chunk,'PUT',[201]);await req(path+'/chunks/'+i,chunk,'PUT',[200])}
 await req(path+'/finalize',undefined,'POST');
 const repeat=await req('/documents',payload,'POST',[200]);assert.equal(repeat.document.id,id);
 const saved=[];for(let offset=0,i=0;offset<bytes.length;offset+=131072,i++)saved.push(await req(path+'/chunks/'+i));assert.equal(hash(Buffer.concat(saved)),file.sha256);
 for(let i=0;i<parsed.length;i+=10)await req(path+'/staging',parsed.slice(i,i+10));
 await req(path+'/staging/complete',{count:parsed.length});
 const raw=await collect(path+'/preview','rows'),header=raw.find(r=>locatorKey(r)===locatorKey({locator:config.headerLocator}));
 assert.ok(header,filename+' header');const d=(await req(path)).document,{headerName,account,headerLocator,...mapping}=config;
 const mapped=await req(l+'/mapping',{revision:d.revision,config:{...mapping,accountId:accounts.get(account),headerId:header.id}});
 let done;for(let i=0;i<=Math.ceil(parsed.length/10)+1;i++){done=await req(l+'/normalize',{version:mapped.version});if(done.done)break}assert.ok(done.done);assert.equal(done.balance.invalid,0);if(mapping.balance!==undefined)assert.equal(done.balance.status,'passed');
 const normalized=await collect(l+'/normalized','rows'),want=manifest.rows.filter(r=>r.file===filename&&r.disposition==='candidate');
 assert.equal(normalized.filter(r=>r.disposition==='candidate').length,want.length);
 for(const w of want){const row=normalized.find(r=>locatorKey(r)===locatorKey({locator:w.locator}));assert.ok(row,w.canonicalId);assert.equal(row.amount,w.expectedAmount);assert.equal(row.date,golden.get(w.canonicalId).date);assert.equal(row.description,golden.get(w.canonicalId).description.trim());const evidence={id,rawId:row.rawId,version:mapped.version,duplicate:w.duplicate};if(w.duplicate){assert.ok(ids.has(w.canonicalId));await req('/reconciliation/overlaps',{id:randomUUID(),documentId:id,rawId:row.rawId,version:mapped.version,transactionId:ids.get(w.canonicalId),transactionRevision:1,decision:'duplicate',reason:'Synthetic issuer reference verified'});const e=await req('/reconciliation/transactions/'+ids.get(w.canonicalId)+'/evidence');assert.equal(e.sources.length,2)}else rawIds.set(w.canonicalId,evidence)}
 // Approve only from fixture's explicit reviewed truth; unknown and reversals deferred.
 for(const w of want.filter(w=>!w.duplicate)){const r=golden.get(w.canonicalId);if(r.status==='pending'||r.type==='reversal')continue;const e=rawIds.get(r.id),cmd={version:e.version,rawId:e.rawId,type:r.type,reason:'Synthetic golden economic type reviewed'};const approved=await req(l+'/approve',cmd,'POST',[201]);ids.set(r.id,approved.transactionId)}
 docs.push({filename,candidates:want.length,raw:parsed.length,balance:done.balance.status,status:(await req(path)).document.status});console.log('DOCUMENT '+JSON.stringify(docs.at(-1)));
}
for(const l of links.filter(l=>l.kind==='reversal')){const e=rawIds.get(l.counterpart);const r=await req('/reconciliation/reversals',{id:randomUUID(),documentId:e.id,rawId:e.rawId,version:e.version,originalId:ids.get(l.original),originalRevision:1,reason:'Synthetic original and reversal verified'});ids.set(l.counterpart,r.transactionId)}
const payoutLinks=new Map();
for(const l of links.filter(l=>['purchase_refund','card_payment','internal_transfer','gateway_settlement'].includes(l.kind))){const id=randomUUID();await req('/reconciliation/links',{id,kind:l.kind,leftId:ids.get(l.original),rightId:ids.get(l.counterpart),leftRevision:1,rightRevision:1,amount:dec(l.allocatedMinor),reason:'Synthetic counterpart explicitly verified'});if(l.kind==='gateway_settlement')payoutLinks.set(l.original,id)}
for(const l of links.filter(l=>l.kind==='gateway_batch'))await req('/reconciliation/gateway-batches',{id:randomUUID(),payoutLinkId:payoutLinks.get(l.payout),componentIds:l.components.map(id=>ids.get(id)),reason:'Synthetic settlement components verified'});
await test('218 approved canonical IDs, 228 linked sources, 1 pending',()=>{assert.equal(ids.size,218);assert.equal(get("SELECT count(*) n FROM transactions WHERE review_status='approved'").n,218);assert.equal(get('SELECT count(*) n FROM transaction_sources').n,228);assert.equal(get('SELECT count(*) n FROM raw_transactions').n,246)});
const cats=new Map((await req('/classification/settings')).categories.map(c=>[c.name,c.id])),reverse=new Map([...ids].map(([k,v])=>[v,k]));
const preview=await collect('/classification/preview','rows'),version=(await req('/classification/settings')).version;
let classified=0;
for(const p of preview){const g=golden.get(reverse.get(p.id));assert.ok(g);await req('/classification/apply',{id:randomUUID(),version,rows:[{id:p.id,revision:p.revision,transactionRevision:p.transaction_revision}],mode:'manual',categoryId:cats.get(g.category),reason:'Synthetic expected category explicitly reviewed'});classified++}
await test('all 218 reviewed classifications applied',()=>assert.equal(classified,218));
let workerResult;globalThis.self={postMessage:r=>{workerResult=r}};await import('../src/export.worker.ts');
const summary={};
for(const currency of ['INR','USD']){
 await test(currency+' full imported ledger matches golden and contributors',async()=>{const s=await req('/analytics/summary?currency='+currency);summary[currency]=s;const m=expected[currency];for(const k of ['gross','refunds','reversals','netExpense','income','merchantIncome','merchantFees','cashOutflow'])assert.equal(s.summary[k],dec(m[k]),k);assert.equal(s.summary.count,m.approved);assert.equal(s.review.pending,m.pending);assert.equal(s.review.pendingValue,dec(m.pendingAbs));const rr=await collect('/analytics/transactions?currency='+currency+'&version='+s.version,'rows');assert.equal(rr.length,m.approved);assert.equal(new Set(rr.map(r=>r.id)).size,rr.length);assert.ok(rr.every(r=>r.source_count>=1));assert.equal(rr.reduce((n,r)=>n+BigInt(r.netExpense.replace('.','')),0n),BigInt(m.netExpense));
 for(const format of ['csv','xlsx']){workerResult=null;self.onmessage({data:{rows:rr,version:s.version,format,scope:'currency='+currency}});assert.ok(workerResult.bytes);const values=format==='csv'?Papa.parse(new TextDecoder().decode(workerResult.bytes),{header:true}).data:XLSX.utils.sheet_to_json(XLSX.read(workerResult.bytes,{type:'array'}).Sheets.Transactions);assert.equal(values.length,m.approved);assert.equal(values.reduce((n,r)=>n+BigInt(String(r['Scoped net expense']).replace('.','')),0n),BigInt(m.netExpense))}});
}
await test('original classification invariants',()=>{for(const r of gold.filter(r=>r.status==='approved')){const t=get('SELECT * FROM transactions WHERE id=?',ids.get(r.id));assert.equal(t.amount_minor,Number(r.minor));assert.equal(t.type,r.type);assert.equal(t.currency,r.currency);assert.equal(t.transaction_date,r.date);assert.equal(t.category_id,cats.get(r.category))}});
console.log(JSON.stringify({migrations,docs,checks,requests,classified,summary:Object.fromEntries(Object.entries(summary).map(([k,v])=>[k,{summary:v.summary,review:v.review}])),pass:checks.filter(x=>x.status==='PASS').length,total:checks.length},null,2));db.close();if(errors.length)process.exitCode=1;
