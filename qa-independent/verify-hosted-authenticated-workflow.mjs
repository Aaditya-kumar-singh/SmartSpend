import {readFileSync,readdirSync,writeFileSync,existsSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e}}});
const {parseCsv,parseExcel}=await import('../src/parsers/tabular.ts');
const {groupPdfPage}=await import('../src/parsers/pdf-layout.ts');
const {locatorKey}=await import('../shared/ingestion.ts');
const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');

// Authorized, disposable synthetic accounts only. Never use a real user's login.
// No service-role key, session file, raw provider error or existing account data.
import {GoTrueClient} from '@supabase/auth-js';
import {mkdirSync} from 'node:fs';
const origin='https://smartspend-qa-261206.kumaraaditya324.workers.dev';
const statePath='release/hosted-auth-regression-state.json';
const evidencePath='release/hosted-auth-regression-evidence.json';
const configResponse=await fetch(origin+'/api/v1/health/ready',{redirect:'error',signal:AbortSignal.timeout(10000)});
assert.equal(configResponse.status,401);
const config=await configResponse.json();
assert.equal(config.mode,'supabase');assert.equal(config.auth.url,'https://hwiwfeeuvbogkvvdzfrg.supabase.co');
assert.match(config.auth.key,/^sb_publishable_[A-Za-z0-9_-]+$/);
if(process.argv[2]==='--preflight'){
 const settings=await fetch(config.auth.url+'/auth/v1/settings',{headers:{apikey:config.auth.key},redirect:'error',signal:AbortSignal.timeout(10000)});
 assert.equal(settings.status,200);const j=await settings.json();
 console.log(JSON.stringify({productionReadiness:401,mode:config.mode,emailEnabled:j.external?.email===true,googleEnabled:j.external?.google===true,signupDisabled:j.disable_signup===true,requiresTwoDisposableAccounts:true,financialWrites:0}));process.exit(0);
}
assert.equal(process.argv[2],'--run','Use --preflight or --run');
assert.equal(process.env.SMARTSPEND_QA_CONFIRM,'SYNTHETIC_ONLY','Explicit synthetic-only approval required');
assert.ok(!existsSync(statePath),'A previous run exists. Do not resume or clear state automatically.');
assert.ok(!existsSync(evidencePath),'Evidence exists. Use separate fresh accounts and archive prior evidence intentionally.');
const emailA=process.env.SMARTSPEND_QA_EMAIL_A??'',emailB=process.env.SMARTSPEND_QA_EMAIL_B??'';
const passA=process.env.SMARTSPEND_QA_PASSWORD_A??'',passB=process.env.SMARTSPEND_QA_PASSWORD_B??'';
delete process.env.SMARTSPEND_QA_PASSWORD_A;delete process.env.SMARTSPEND_QA_PASSWORD_B;
assert.ok(/^smartspend-qa-a-[a-z0-9-]+@example\.test$/.test(emailA)&&/^smartspend-qa-b-[a-z0-9-]+@example\.test$/.test(emailB),'Use two disposable QA email addresses only');
assert.ok(passA.length>=12&&passB.length>=12&&passA!==passB,'Two distinct disposable credentials required');
async function login(email,password){
 const client=new GoTrueClient({url:config.auth.url+'/auth/v1',headers:{apikey:config.auth.key},storageKey:'smartspend-qa-'+randomUUID(),persistSession:false,autoRefreshToken:false,detectSessionInUrl:false});
 const {data,error}=await client.signInWithPassword({email,password});
 if(error||!data.session||data.user?.email!==email||!data.user.email_confirmed_at||data.user.is_anonymous)throw Error('Disposable test identity sign-in failed');
 return {client,id:data.user.id};
}
const a=await login(emailA,passA);let b;try{b=await login(emailB,passB);assert.notEqual(a.id,b.id)}catch(e){await a.client.signOut({scope:'local'}).catch(()=>{});throw e}
const state={next:'init',ids:[],rawIds:[],accounts:[],docs:[],times:[],checks:[],classified:0};
let active=a;
async function token(){const {data,error}=await active.client.getSession();if(error||!data.session||data.session.user.id!==active.id)throw Error('Test session unavailable');return data.session.access_token}
const root='samples/',load=n=>JSON.parse(readFileSync(root+'expected/'+n));
const manifest=load('manifest.json'),gold=load('ledger.json'),expected=load('metrics_by_currency.json'),links=load('reconciliation.json');
const golden=new Map(gold.map(r=>[r.id,r])),ids=new Map(state.ids),rawIds=new Map(state.rawIds),accounts=new Map(state.accounts),docs=state.docs,checks=state.checks,errors=[];let requests=0;
async function req(path,body,method=body===undefined?'GET':'POST',status=[200,201]){
 const headers={'X-SmartSpend-Request':'1',Origin:origin,Authorization:'Bearer '+await token()},init={method,headers,redirect:'manual',signal:AbortSignal.timeout(12000)};
 if(body!==undefined){if(body instanceof Uint8Array)init.body=body;else{headers['Content-Type']='application/json';init.body=JSON.stringify(body)}}
 const start=performance.now(),r=await fetch(origin+'/api/v1'+path,init);requests++;state.times.push({method,path:path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi,':id'),status:r.status,ms:Math.round(performance.now()-start)});
 if(!status.includes(r.status))throw Error(path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi,':id')+' HTTP '+r.status);
 if(r.headers.get('content-type')?.includes('application/json'))return r.json();return new Uint8Array(await r.arrayBuffer());
}
const dec=n=>{const a=BigInt(n),v=a<0n?-a:a;return (a<0n?'-':'')+v/100n+'.'+String(v%100n).padStart(2,'0')};
const ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const hash=b=>createHash('sha256').update(b).digest('hex');
async function parse(b,format){if(format==='csv')return parseCsv(ab(b));if(format!=='pdf')return parseExcel(ab(b),format);const task=getDocument({data:new Uint8Array(b),useSystemFonts:false,disableFontFace:true}),doc=await task.promise,rows=[];try{for(let i=1;i<=doc.numPages;i++){const p=await doc.getPage(i);rows.push(...groupPdfPage((await p.getTextContent()).items.filter(x=>'str'in x),i));p.cleanup()}}finally{await task.destroy()}return rows}
async function collect(path,key){let offset=0,rows=[];do{const p=await req(path+(path.includes('?')?'&':'?')+'offset='+offset);rows.push(...p[key]);offset=p.next}while(offset!==null);return rows}
async function test(name,fn){try{await fn();checks.push({name,status:'PASS'})}catch(e){checks.push({name,status:'FAIL',detail:e.message});errors.push(e.message)}}

async function empty(who){
 active=who;
 assert.deepEqual(await req('/health/ready'),{status:'ready',mode:'supabase'});
 const u=(await req('/documents/usage')).usage;
 for(const field of ['source_bytes','raw_bytes','raw_rows','canonical_rows'])assert.equal(u[field],0,'Test workspace is not empty');
 assert.equal((await req('/ledger/accounts')).accounts.length,0);
 assert.equal((await req('/documents')).documents.length,0);
 for(const currency of ['INR','USD'])assert.equal((await req('/analytics/summary?currency='+currency)).summary.count,0);
}
async function isolate(){
 active=b;
 assert.equal((await req('/ledger/accounts')).accounts.length,0);
 assert.equal((await req('/documents')).documents.length,0);
 const doc=rawIds.values().next().value?.id,tid=ids.values().next().value;
 assert.ok(doc&&tid);
 for(const p of ['/documents/'+doc,'/documents/'+doc+'/chunks/0','/documents/'+doc+'/preview','/review/transactions/'+tid])await req(p,undefined,'GET',[404]);
 assert.equal((await req('/reconciliation/transactions/'+tid+'/evidence')).sources.length,0);
 await req('/documents/'+doc+'/finalize',undefined,'POST',[404]);
 for(const currency of ['INR','USD'])assert.equal((await req('/analytics/summary?currency='+currency)).summary.count,0);
 active=a;checks.push({name:'Separate authenticated identity denied synthetic A records and writes',status:'PASS'});
}
try{
 await empty(a);await empty(b);active=a;
 mkdirSync('release',{recursive:true});writeFileSync(statePath,JSON.stringify({status:'started',syntheticOnly:true}),{flag:'wx'});
 for(const phase of ['init','file0','file1','file2','file3','file4','file5','file6','reconcile','classify','report']){
  assert.equal(state.next,phase);active=a;
if(phase==='init'){
 assert.deepEqual(await req('/health/ready'),{status:'ready',mode:'supabase'});const usage=(await req('/documents/usage')).usage;assert.equal(usage.source_bytes,0);assert.equal(usage.raw_rows,0);assert.equal(usage.canonical_rows,0);assert.equal((await req('/ledger/accounts')).accounts.length,0);
 for(const a of manifest.accounts){const id=randomUUID();await req('/ledger/accounts',{id,name:a.id,institution:'Synthetic',type:a.kind,currency:a.currency,ownerConfirmed:true,maskedIdentifier:'0123'});accounts.set(a.id,id)}
 state.next='file0';
}else if(/^file[0-6]$/.test(phase)){
for(const file of manifest.files.filter(f=>f.path.startsWith('input/')).slice(Number(phase.slice(4)),Number(phase.slice(4))+1)){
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
state.next=phase==='file6'?'reconcile':'file'+(Number(phase.slice(4))+1);
}else if(phase==='reconcile'){
for(const l of links.filter(l=>l.kind==='reversal')){const e=rawIds.get(l.counterpart);const r=await req('/reconciliation/reversals',{id:randomUUID(),documentId:e.id,rawId:e.rawId,version:e.version,originalId:ids.get(l.original),originalRevision:1,reason:'Synthetic original and reversal verified'});ids.set(l.counterpart,r.transactionId)}
const payoutLinks=new Map();
for(const l of links.filter(l=>['purchase_refund','card_payment','internal_transfer','gateway_settlement'].includes(l.kind))){const id=randomUUID();await req('/reconciliation/links',{id,kind:l.kind,leftId:ids.get(l.original),rightId:ids.get(l.counterpart),leftRevision:1,rightRevision:1,amount:dec(l.allocatedMinor),reason:'Synthetic counterpart explicitly verified'});if(l.kind==='gateway_settlement')payoutLinks.set(l.original,id)}
for(const l of links.filter(l=>l.kind==='gateway_batch'))await req('/reconciliation/gateway-batches',{id:randomUUID(),payoutLinkId:payoutLinks.get(l.payout),componentIds:l.components.map(id=>ids.get(id)),reason:'Synthetic settlement components verified'});
await test('218 approved IDs and 246 source rows',async()=>{assert.equal(ids.size,218);const u=(await req('/documents/usage')).usage;assert.equal(u.canonical_rows,218);assert.equal(u.raw_rows,246)});
state.next='classify';
}else if(phase==='classify'){
const cats=new Map((await req('/classification/settings')).categories.map(c=>[c.name,c.id])),reverse=new Map([...ids].map(([k,v])=>[v,k]));
const preview=await collect('/classification/preview','rows'),version=(await req('/classification/settings')).version;
let classified=0;const groups=new Map();
for(const p of preview){const g=golden.get(reverse.get(p.id));assert.ok(g);const k=cats.get(g.category);assert.ok(k);if(!groups.has(k))groups.set(k,[]);groups.get(k).push({id:p.id,revision:p.revision,transactionRevision:p.transaction_revision})}
for(const [categoryId,rows] of groups)for(let i=0;i<rows.length;i+=10){const batch=rows.slice(i,i+10);await req('/classification/apply',{id:randomUUID(),version,rows:batch,mode:'manual',categoryId,reason:'Synthetic expected category explicitly reviewed'});classified+=batch.length}
state.classified=classified;await test('all 218 reviewed classifications applied',()=>assert.equal(classified,218));state.next='report';
}else if(phase==='report'){
let workerResult;globalThis.self={postMessage:r=>{workerResult=r}};await import('../src/export.worker.ts');
const summary={};
for(const currency of ['INR','USD']){
 await test(currency+' full imported ledger matches golden and contributors',async()=>{const s=await req('/analytics/summary?currency='+currency);summary[currency]=s;const m=expected[currency];for(const k of ['gross','refunds','reversals','netExpense','income','merchantIncome','merchantFees','cashOutflow'])assert.equal(s.summary[k],dec(m[k]),k);assert.equal(s.summary.count,m.approved);assert.equal(s.review.pending,m.pending);assert.equal(s.review.pendingValue,dec(m.pendingAbs));const rr=await collect('/analytics/transactions?currency='+currency+'&version='+s.version,'rows');assert.equal(rr.length,m.approved);assert.equal(new Set(rr.map(r=>r.id)).size,rr.length);assert.ok(rr.every(r=>r.source_count>=1));assert.equal(rr.reduce((n,r)=>n+BigInt(r.netExpense.replace('.','')),0n),BigInt(m.netExpense));
 for(const format of ['csv','xlsx']){workerResult=null;self.onmessage({data:{rows:rr,version:s.version,format,scope:'currency='+currency}});assert.ok(workerResult.bytes);const values=format==='csv'?Papa.parse(new TextDecoder().decode(workerResult.bytes),{header:true}).data:XLSX.utils.sheet_to_json(XLSX.read(workerResult.bytes,{type:'array'}).Sheets.Transactions);assert.equal(values.length,m.approved);assert.equal(values.reduce((n,r)=>n+BigInt(String(r['Scoped net expense']).replace('.','')),0n),BigInt(m.netExpense))}});
}
state.summary=Object.fromEntries(Object.entries(summary).map(([k,v])=>[k,{summary:v.summary,review:v.review}]));state.next='done';
}else throw Error('Invalid phase');
if(errors.length)throw Error('One or more golden assertions failed');state.ids=[...ids];state.rawIds=[...rawIds];state.accounts=[...accounts];writeFileSync(statePath,JSON.stringify(state,null,2)+'\n');console.log(JSON.stringify({phase,next:state.next,totalRequests:state.times.length,documents:docs.length,approved:ids.size,classified:state.classified}));
  if(phase==='file0'||phase==='report')await isolate();
 }
 const evidence={scope:'Real password sessions of two disposable confirmed test identities; actual hosted API and client parser/export serialization; no browser OAuth or email delivery assertion',checks,totalRequests:state.times.length,documents:docs.length,approved:ids.size,classified:state.classified,summary:state.summary,syntheticOnly:true};
 writeFileSync(evidencePath,JSON.stringify(evidence,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(evidence,null,2));
}finally{await Promise.allSettled([a.client.signOut({scope:'local'}),b.client.signOut({scope:'local'})])}
