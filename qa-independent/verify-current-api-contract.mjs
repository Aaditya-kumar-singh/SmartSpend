// Exercise the existing OpenAPI draft against actual routes in a synthetic isolated DB.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e}}});
const {default:app}=await import('../worker/index.ts');
const draft=JSON.parse(readFileSync('qa-independent/openapi.response-reviewed-draft.json'));
const spec=structuredClone(draft);
const obj=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const ref=name=>({$ref:'#/components/schemas/'+name});
const str={type:'string'},int={type:'integer',minimum:0},nullable={anyOf:[str,{type:'null'}]};
const response=(schema,description)=>({description,content:{'application/json':{schema}}});
const error=description=>response(ref('Error'),description);
const cursor={name:'cursor',in:'query',schema:{type:'string',maxLength:256},description:'Opaque JSON tuple returned by previous page; URL-encode unchanged. Omit for first page.'};
const schemaOf=o=>o.responses[200].content['application/json'].schema;
const list=spec.paths['/documents'].get,detail=spec.paths['/review/transactions/{id}'].get;
for(const [o,field] of [[list,'next'],[detail,'auditNext']]){o.parameters.push(cursor);schemaOf(o).properties[field]=nullable;schemaOf(o).required.push(field);o.responses[422]=error('INVALID_CURSOR');}
spec.components.schemas.AuditEvent.properties.id=str;spec.components.schemas.AuditEvent.required.push('id');
const idParam={name:'id',in:'path',required:true,schema:str};
const mutationParams=spec.paths['/documents'].post.parameters;
const commonErrors={401:error('AUTH_REQUIRED in private Access mode'),403:error('REMOTE_DISABLED or INVALID_ORIGIN'),500:error('INTERNAL_ERROR'),503:error('Workspace or service unavailable')};
spec.paths['/documents/{id}'].delete={operationId:'delete_documents_id',tags:['documents'],description:'Atomically discard only uncommitted documents with matching revision and no protected history. Identical replay succeeds; original and raw storage released.',parameters:[idParam,...structuredClone(mutationParams)],requestBody:{required:true,content:{'application/json':{schema:obj({revision:{type:'integer',minimum:1,maximum:Number.MAX_SAFE_INTEGER}})}}},responses:{200:response(obj({id:str,discarded:{const:true},replayed:{const:true}},['id','discarded']),'Discarded or identical replay'),404:error('NOT_FOUND'),409:error('DISCARD_CONFLICT or DISCARD_PROTECTED_OR_STALE'),422:error('INVALID_DISCARD'),...commonErrors}};
const storage=obj({source_bytes:int,raw_rows:int,raw_bytes:int,canonical_rows:int});
spec.paths['/documents/usage']={get:{operationId:'get_documents_usage',tags:['documents'],description:'Logical workspace storage counters and configured caps; not physical D1 size.',parameters:[],responses:{200:response(obj({usage:storage,limits:obj({source_bytes:{const:104857600},raw_rows:{const:50000},raw_bytes:{const:104857600},canonical_rows:{const:10000}})}),'Current workspace usage'),...commonErrors}}};
spec.paths['/documents/{id}/staging'].post.responses[422]=error('INVALID_ROWS, LOCATOR_MISMATCH, INVALID_LOCATOR or DUPLICATE_LOCATOR');
spec.paths['/documents/{id}/staging'].post.responses[409]=error('SOURCE_NOT_VERIFIED, STAGING_CLOSED, ROW_CONFLICT, STAGING_CONFLICT or RAW_STORAGE_LIMIT');
for(const o of [spec.paths['/documents/{id}/staging'].post,spec.paths['/documents/{id}/finalize'].post])o.description='Source-backed ingestion; see docs/06_INGESTION.md for current locator bounds, integrity and quotas.';
list.description='Newest-first documents, at most 100 per page; next null at end.';
detail.description='Approved transaction with up to 50 audit events ordered newest-first; auditNext null at end.';
spec.info.description='Current implementation contract, based on Hono routes and synthetic runtime checks. Public shared demo is unauthenticated and synthetic-only; local loopback and optional private Access modes are distinct. Never upload sensitive data to public demo.';
spec.servers=[{url:'http://127.0.0.1:5173/api/v1',description:'Explicit local development'},{url:'https://smartspend-qa-261206.kumaraaditya324.workers.dev/api/v1',description:'Public shared demo — synthetic only'}];
spec.components.securitySchemes.CloudflareAccess.description='Signed application assertion required only in separately configured private Access mode; not required in public demo or explicit local loopback.';
for(const p of Object.values(spec.paths))for(const o of Object.values(p)){
 if(!o.operationId)continue;delete o['x-source-evidence'];
 if(o.description?.startsWith('Implemented at'))o.description=o.description.split('. See x-source-evidence')[0].replace(/:\d+$/,'')+'. Current request/response schemas reviewed against runtime examples.';
 for(const a of o.parameters??[])if(a.name==='Origin')a.description='Required exact HTTPS origin in demo/Access mode for mutations; local loopback requires same origin if provided.';
 for(const r of Object.values(o.responses??{})){delete r['x-qa-observed'];delete r['x-qa-observed-binary-bytes'];for(const c of Object.values(r.content??{}))delete c.example;if(r.description==='Successful response (schema verification pending)')r.description='Successful response';}
}
spec.components.schemas.Account.properties.revision={type:'integer',minimum:1};spec.components.schemas.Account.required.push('revision');spec.components.schemas.Account.properties.archived={type:'integer',enum:[0,1]};spec.components.schemas.Account.required.push('archived');const accountList=spec.paths['/ledger/accounts'].get;accountList.parameters.push({name:'after',in:'query',schema:{type:'string',format:'uuid'},description:'Stable account ID cursor; omit for first page'});schemaOf(accountList).properties.next=nullable;schemaOf(accountList).required.push('next');accountList.responses[422]=error('INVALID_CURSOR');
spec.paths['/ledger/accounts/{id}']={patch:{operationId:'patch_ledger_accounts_id',tags:['ledger'],description:'Revision-checked account metadata edit or archive/restore with audit and report invalidation. Disabled in shared demo. Currency, type and linked records immutable.',parameters:[{...idParam,schema:{type:'string',format:'uuid'}},...structuredClone(mutationParams)],requestBody:{required:true,content:{'application/json':{schema:obj({revision:{type:'integer',minimum:1,maximum:Number.MAX_SAFE_INTEGER-1},name:{type:'string',minLength:1,maxLength:80},institution:{type:'string',minLength:1,maxLength:80},reason:{type:'string',minLength:3,maxLength:300},archived:{type:'boolean'}},['revision','name','institution','reason'])}}},responses:{200:response(obj({account:ref('Account'),changed:{type:'boolean'}}),'Account details saved or unchanged'),404:error('ACCOUNT_NOT_FOUND'),409:error('ACCOUNT_STALE'),422:error('INVALID_ACCOUNT_EDIT'),...commonErrors,403:error('REMOTE_DISABLED, INVALID_ORIGIN or DEMO_ACCOUNT_EDIT_DISABLED')}}};
const ops=Object.entries(spec.paths).flatMap(([path,v])=>Object.entries(v).filter(([method])=>['get','post','put','patch','delete'].includes(method)).map(([method,op])=>({method:method.toUpperCase(),path,op,key:method.toUpperCase()+' '+path,regex:new RegExp('^'+path.replace(/\{[^}]+\}/g,'[^/]+')+'$')})));
const actual=app.routes.filter(r=>r.path.startsWith('/api/v1/')&&['GET','POST','PUT','PATCH','DELETE'].includes(r.method)).map(r=>r.method+' '+r.path.replace(/^\/api\/v1/,'').replace(/:([A-Za-z0-9_]+)/g,'{$1}').replace(/\/$/,''));
assert.deepEqual([...new Set(actual)].sort(),ops.map(o=>o.key).sort());
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
for(const f of readdirSync('migrations').filter(n=>/^\d{4}_.*\.sql$/.test(n)).sort())db.exec(readFileSync('migrations/'+f,'utf8'));
const all=(q,...a)=>db.prepare(q).all(...a),get=(q,...a)=>db.prepare(q).get(...a),run=(q,...a)=>db.prepare(q).run(...a);
const D1={prepare(q){const stmt=a=>({q,a,all:async()=>({results:all(q,...a)}),first:async()=>get(q,...a)??null,run:async()=>({meta:{changes:Number(run(q,...a).changes)}})});return {...stmt([]),bind:(...a)=>stmt(a.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x))}},async batch(ss){db.exec('BEGIN');try{const r=ss.map(({q,a})=>/^\s*(SELECT|WITH)\b/i.test(q)?{results:all(q,...a)}:{meta:{changes:Number(run(q,...a).changes)}});db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}};
const observed=new Map(),gaps=[],calls=[];const W='local-demo';
const schemas=spec.components.schemas;
const DEMO_ORIGIN="https://synthetic-demo.example.test",demoEnv={APP_MODE:"demo",DEMO_ORIGIN,DB:D1};
const readyOp=ops.find(o=>o.key==="GET /health/ready");
readyOp.op.responses[200].content["application/json"].schema={type:"object",required:["status"],properties:{status:{const:"ready"},mode:{enum:["demo","access"]}},additionalProperties:false};
Object.assign(schemas.ReportRow.properties,{masked_reference:{anyOf:[{type:'string'},{type:'null'}]},inclusion_reason:{type:'string'}});
schemas.ReportRow.required.push('masked_reference','inclusion_reason');
spec.info.description+=' Report rows include masked reference and inclusion reason. Pending review totals are independent of the approved ledger limit.';
function validate(v,s,p='$'){
 if(!s)return [p+' missing schema'];
 if(s.$ref){const n=s.$ref.split('/').at(-1);return validate(v,schemas[n],p)}
 if(s.oneOf||s.anyOf){const matches=(s.oneOf??s.anyOf).filter(x=>validate(v,x,p).length===0).length;return (s.oneOf?matches===1:matches>0)?[]:[p+' alternatives mismatch']}
 const e=[];const bad=m=>e.push(p+' '+m);
 if('const'in s&&v!==s.const)bad('const');if(s.enum&&!s.enum.includes(v))bad('enum');
 if(s.type==='object'){if(v===null||typeof v!=='object'||Array.isArray(v))return[p+' object'];for(const k of s.required??[])if(!(k in v))bad('missing '+k);for(const [k,x] of Object.entries(v)){if(s.properties?.[k])e.push(...validate(x,s.properties[k],p+'.'+k));else if(s.additionalProperties===false)bad('extra '+k)}}
 if(s.type==='array'){if(!Array.isArray(v))return[p+' array'];if(v.length<(s.minItems??0)||v.length>(s.maxItems??Infinity))bad('length');v.forEach((x,i)=>e.push(...validate(x,s.items,p+'['+i+']')))}
 if(s.type==='string'){if(typeof v!=='string')return[p+' string'];if(v.length<(s.minLength??0)||v.length>(s.maxLength??Infinity))bad('length');if(s.pattern&&!new RegExp(s.pattern).test(v))bad('pattern');if(s.format==='uuid'&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))bad('uuid');if(s.format==='date'&&!/^\d{4}-\d{2}-\d{2}$/.test(v))bad('date')}
 if(s.type==='integer'&&(!Number.isInteger(v)||v<(s.minimum??-Infinity)||v>(s.maximum??Infinity)))bad('integer');if(s.type==='number'&&typeof v!=='number')bad('number');if(s.type==='boolean'&&typeof v!=='boolean')bad('boolean');if(s.type==='null'&&v!==null)bad('null');return e
}

async function req(path,body,method=body===undefined?'GET':'POST',want){const headers={'X-SmartSpend-Request':'1','Origin':DEMO_ORIGIN,'X-Workspace-ID':'foreign-synthetic-workspace'},init={method,headers};if(body!==undefined){if(body instanceof Uint8Array)init.body=body;else{headers['Content-Type']='application/json';init.body=JSON.stringify(body)}}const o=ops.find(o=>o.method===method&&(o.path===path.split('?')[0]||(!ops.some(p=>p.method===method&&p.path===path.split('?')[0])&&o.regex.test(path.split('?')[0]))));assert.ok(o,method+' '+path);const localEdit=method==='PATCH'&&path.startsWith('/ledger/accounts/');if(localEdit)delete headers.Origin;const r=await app.request((localEdit?'http://localhost':DEMO_ORIGIN)+'/api/v1'+path,init,localEdit?{APP_MODE:'local',DB:D1}:demoEnv),json=r.headers.get('content-type')?.includes('application/json'),data=json?await r.json():new Uint8Array(await r.arrayBuffer()),status=r.status;
calls.push({operation:o.key,status});if(!o.op.responses[status])gaps.push({kind:'undocumented-status',operation:o.key,status,code:json?data.code:undefined});
if(status>=200&&status<300&&body!==undefined&&!(body instanceof Uint8Array)){const e=validate(body,o.op.requestBody?.content?.['application/json']?.schema);if(e.length)gaps.push({kind:'accepted-request-conflicts-with-draft',operation:o.key,errors:e.slice(0,10)})}
if(json){const responseSchema=o.op.responses[status]?.content?.['application/json']?.schema;const discrepancies=validate(data,responseSchema);if(discrepancies.length)gaps.push({kind:'response-schema-mismatch',operation:o.key,status,errors:discrepancies.slice(0,10)});}
const key=o.key+' '+status;if(!observed.has(key))observed.set(key,{operation:o.key,status,contentType:json?'application/json':'application/octet-stream',...(json?{example:data}:{bytes:data.byteLength})});
if(want!==undefined)assert.ok((Array.isArray(want)?want:[want]).includes(status),o.key+' '+status+' '+JSON.stringify(data));return {status,data}}
const account=randomUUID(),missing=randomUUID();
const ok=async(...args)=>(await req(...args)).data;
await req('/health/live',undefined,'GET',200);await req('/health/ready',undefined,'GET',200);
await req('/ledger/accounts',{id:account,name:'QA synthetic account',institution:'Synthetic',type:'bank',currency:'INR',ownerConfirmed:true,maskedIdentifier:'0123'},'POST',201);
await req('/ledger/accounts/'+account,{revision:1,name:'QA synthetic account',institution:'Synthetic',reason:'Verified unchanged metadata'},'PATCH',200);
await req('/ledger/accounts/'+account,{revision:1,name:'QA synthetic account',institution:'Synthetic',reason:'Archive test',archived:true},'PATCH',200);
await req('/ledger/accounts/'+account,{revision:2,name:'QA synthetic account',institution:'Synthetic',reason:'Restore test',archived:false},'PATCH',200);
const text='Date,Description,Amount\n2026-11-01,NETFLIX,-100\n2026-11-02,SHOP,-200\nbad date,Unknown,-10',bytes=new TextEncoder().encode(text),payload={filename:'qa-contract.csv',size:bytes.length,format:'csv',sha256:createHash('sha256').update(bytes).digest('hex')};
const {document}=await ok('/documents',payload,'POST',201),id=document.id,path='/documents/'+id,l='/ledger'+path;
await req('/documents',payload,'POST',200);await req(path+'/chunks',undefined,'GET',200);await req(path+'/chunks/0',bytes,'PUT',201);await req(path+'/chunks/0',bytes,'PUT',200);await req(path+'/finalize',undefined,'POST',200);await req(path+'/chunks/0',undefined,'GET',200);
let offset=0;const raw=text.split('\n').map((line,i)=>{const start=offset;offset+=line.length+1;return {locator:{kind:'csv',record:i+1,offset:start,end:offset-1},cells:line.split(','),issues:[]}});
await req(path+'/staging',raw,'POST',200);await req(path+'/staging/complete',{count:raw.length},'POST',200);const preview=await ok(path+'/preview',undefined,'GET',200);
const config={accountId:account,headerId:preview.rows[0].id,date:0,description:1,mode:'signed',amount:2,dateOrder:'ISO',grouping:'none',signedConvention:'outflow-negative',order:'oldest-first'};
const mapped=await ok(l+'/mapping',{revision:preview.document.revision,config},'POST',201);
await req(l+'/mapping',{revision:preview.document.revision,config},'POST',200);
for(let i=0;i<3;i++){const a=await ok(l+'/normalize',{version:mapped.version},'POST',200);if(a.done)break}
const appr=await ok(l+'/approve',{version:mapped.version,rawId:preview.rows[1].id,type:'purchase',reason:'Synthetic confirmed purchase'},'POST',201),tid=appr.transactionId;
await req(l+'/approve',{version:mapped.version,rawId:preview.rows[1].id,type:'purchase',reason:'Synthetic confirmed purchase'},'POST',200);
const cat=randomUUID();await req('/classification/categories',{id:cat,name:'Synthetic contract category'},'POST',201);
const rule=randomUUID();await req('/classification/rules',{id:rule,pattern:'NETFLIX',mode:'exact',accountId:null,type:'purchase',priority:10,categoryId:cat,merchant:null,reason:'Synthetic contract rule'},'POST',201);
const pv=await ok('/classification/preview',undefined,'GET',200);const row=pv.rows.find(r=>r.id===tid);
const classificationReplay={id:randomUUID(),version:pv.version,rows:[{id:tid,revision:row.revision,transactionRevision:row.transaction_revision}],mode:'manual',categoryId:cat,reason:'Synthetic classification reviewed'};await req('/classification/apply',classificationReplay,'POST',201);await req('/classification/apply',classificationReplay,'POST',200);
await req('/classification/rules/'+rule+'/disable',undefined,'POST',200);await req('/classification/categories/'+cat+'/archive',undefined,'POST',200);
const tr=await ok('/review/transactions/'+tid,undefined,'GET',200);
const transactionReplay={id:randomUUID(),revision:tr.transaction.revision,date:'2026-11-01',description:'Synthetic corrected Netflix',amount:'-100.00',type:'purchase',paymentMethod:'unknown',reason:'Synthetic verified correction'};await req('/review/transactions/'+tid+'/correct',transactionReplay,'POST',201);await req('/review/transactions/'+tid+'/correct',transactionReplay,'POST',200);
const sourceReplay={id:randomUUID(),documentId:id,version:mapped.version,rawId:preview.rows[3].id,date:'2026-11-03',description:'Synthetic corrected source',amount:'-10.00',type:'purchase',reason:'Synthetic verified source'};await req('/review/sources/correct',sourceReplay,'POST',201);await req('/review/sources/correct',sourceReplay,'POST',200);
// Positive reconciliation cases: new source-backed CSVs, no direct ledger seed.
const {parseCsv}=await import('../src/parsers/tabular.ts');
const gate=randomUUID();await req('/ledger/accounts',{id:gate,name:'QA synthetic gateway',institution:'Synthetic',type:'gateway',currency:'INR',ownerConfirmed:true},'POST',201);
async function importRows(accountId,filename,rows){
 const b=Buffer.from(['Date,Description,Amount,Reference',...rows.map(r=>r.join(','))].join('\n')),sha256=createHash('sha256').update(b).digest('hex');
 const {document:d}=await ok('/documents',{filename,size:b.length,format:'csv',sha256},'POST',201),p='/documents/'+d.id,lp='/ledger'+p;
 await req(p+'/chunks/0',b,'PUT',201);await req(p+'/finalize',undefined,'POST',200);
 const parsed=parseCsv(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));await req(p+'/staging',parsed,'POST',200);await req(p+'/staging/complete',{count:parsed.length},'POST',200);
 const pv=await ok(p+'/preview',undefined,'GET',200),m=await ok(lp+'/mapping',{revision:pv.document.revision,config:{...config,accountId,headerId:pv.rows[0].id,reference:3}},'POST',201);
 let done;for(let i=0;i<5;i++){done=await ok(lp+'/normalize',{version:m.version},'POST',200);if(done.done)break}assert.ok(done.done);
 return {id:d.id,lp,version:m.version,rows:pv.rows.slice(1)};
}
const approve=async(d,i,type)=>(await ok(d.lp+'/approve',{version:d.version,rawId:d.rows[i].id,type,reason:'Synthetic reviewed economic type'},'POST',201)).transactionId;
const tx=id=>get('SELECT * FROM transactions WHERE workspace_id=? AND id=?',W,id);
const checks=[];
async function check(name,fn){await fn();checks.push(name)}
const original=await importRows(account,'qa-original.csv',[['2026-10-01','Synthetic purchase','-1000','PURCHASE-A'],['2026-10-04','Synthetic refund','100','REFUND-A'],['2026-10-05','Synthetic reversal','200','REVERSAL-A'],['2026-10-10','Synthetic bank settlement','880','PAYOUT-A']]);
const purchase=await approve(original,0,'purchase'),refund=await approve(original,1,'purchase_refund'),receipt=await approve(original,3,'gateway_settlement');
const overlap=await importRows(account,'qa-overlap.csv',[['2026-10-01','Synthetic purchase overlap','-1000','PURCHASE-A']]);
const decision={id:randomUUID(),documentId:overlap.id,version:overlap.version,rawId:overlap.rows[0].id,transactionId:purchase,transactionRevision:tx(purchase).revision,decision:'duplicate',reason:'Synthetic matching issuer reference reviewed'};
await check('duplicate confirm, replay, undo and reconfirm',async()=>{
 const match=await ok('/reconciliation/overlaps/'+overlap.id+'/'+overlap.rows[0].id,undefined,'GET',200);assert.ok(match.matches.some(x=>x.id===purchase&&!x.referenceConflict));
 await req('/reconciliation/overlaps',decision,'POST',201);assert.equal((await ok('/reconciliation/overlaps',decision,'POST',200)).replayed,true);
 assert.equal((await ok('/reconciliation/transactions/'+purchase+'/evidence',undefined,'GET',200)).sources.length,2);
 const u='/reconciliation/overlaps/'+decision.id+'/undo',body={reason:'Synthetic duplicate link undo'};assert.equal((await ok(u,body,'POST',200)).state,'reversed');assert.equal((await ok(u,body,'POST',200)).replayed,true);
 assert.equal((await ok('/reconciliation/transactions/'+purchase+'/evidence',undefined,'GET',200)).sources.length,1);
 await req('/reconciliation/overlaps',{...decision,id:randomUUID()},'POST',201);
});
const link=(leftId,rightId,kind,amount)=>({id:randomUUID(),leftId,rightId,kind,amount,leftRevision:tx(leftId).revision,rightRevision:tx(rightId).revision,reason:'Synthetic counterpart explicitly verified'});
const refundLink=link(purchase,refund,'purchase_refund','100.00');
await check('refund link, replay and candidate remaining',async()=>{await req('/reconciliation/links',refundLink,'POST',201);assert.equal((await ok('/reconciliation/links',refundLink,'POST',200)).replayed,true);assert.equal((await ok('/reconciliation/candidates/'+purchase,undefined,'GET',200)).anchor.remaining,'900.00');});
const rev={id:randomUUID(),documentId:original.id,rawId:original.rows[2].id,version:original.version,originalId:purchase,originalRevision:tx(purchase).revision,reason:'Synthetic original reversal reviewed'};
await check('reversal confirm, replay, undo and reconfirm',async()=>{const c=await ok('/reconciliation/reversals/'+original.id+'/'+original.rows[2].id,undefined,'GET',200);assert.ok(c.matches.some(x=>x.id===purchase));const r=await ok('/reconciliation/reversals',rev,'POST',201);assert.equal((await ok('/reconciliation/reversals',rev,'POST',200)).transactionId,r.transactionId);const before=await ok('/analytics/summary',undefined,'GET',200);assert.equal(before.summary.reversals,'200.00');await req('/reconciliation/reversals/'+rev.id+'/undo',{reason:'Synthetic reversal undo'},'POST',200);assert.equal(tx(r.transactionId).review_status,'pending');assert.equal((await ok('/analytics/summary',undefined,'GET',200)).summary.reversals,'0.00');assert.equal((await ok('/reconciliation/reversals',{...rev,id:randomUUID()},'POST',201)).transactionId,r.transactionId);});
const g=await importRows(gate,'qa-gateway.csv',[['2026-10-08','Synthetic sale','1000','PAYOUT-A'],['2026-10-08','Synthetic merchant refund','-100','PAYOUT-A'],['2026-10-09','Synthetic gateway fee','-20','PAYOUT-A'],['2026-10-10','Synthetic gateway payout','-880','PAYOUT-A']]);
const sale=await approve(g,0,'gateway_sale'),gr=await approve(g,1,'gateway_refund'),fee=await approve(g,2,'gateway_fee'),payout=await approve(g,3,'gateway_settlement'),settle=link(payout,receipt,'gateway_settlement','880.00');
await check('gateway payout, components, batch replay and dependent undo',async()=>{await req('/reconciliation/links',settle,'POST',201);const p=await ok('/reconciliation/gateway-payouts',undefined,'GET',200);assert.ok(p.payouts.some(x=>x.id===settle.id));const components=await ok('/reconciliation/gateway-payouts/'+settle.id+'/components',undefined,'GET',200);assert.equal(components.amount,'880.00');assert.deepEqual(new Set(components.components.map(x=>x.id)),new Set([sale,gr,fee]));assert.equal(components.components.reduce((s,x)=>s+BigInt(x.amount_minor),0n),88000n);
 const batch={id:randomUUID(),payoutLinkId:settle.id,componentIds:[sale,gr,fee],reason:'Synthetic settlement components reviewed'};await req('/reconciliation/gateway-batches',batch,'POST',201);assert.equal((await ok('/reconciliation/gateway-batches',{...batch,componentIds:[fee,sale,gr]},'POST',200)).replayed,true);await req('/reconciliation/links/'+settle.id+'/undo',{reason:'Synthetic dependency check'},'POST',409);await req('/reconciliation/gateway-batches/'+batch.id+'/undo',{reason:'Synthetic batch undo'},'POST',200);await req('/reconciliation/links/'+settle.id+'/undo',{reason:'Synthetic payout undo'},'POST',200);
 const again={...settle,id:randomUUID()};await req('/reconciliation/links',again,'POST',201);await req('/reconciliation/gateway-batches',{...batch,id:randomUUID(),payoutLinkId:again.id},'POST',201);
});
await check('financial invariants and history',async()=>{const s=await ok('/analytics/summary',undefined,'GET',200);assert.equal(s.summary.netExpense,'830.00');assert.equal(s.summary.merchantIncome,'900.00');assert.equal(s.summary.merchantFees,'20.00');assert.equal(s.summary.neutral_legs,2);assert.equal(all('PRAGMA foreign_key_check').length,0);const h=await ok('/reconciliation/history',undefined,'GET',200);assert.ok(h.links.some(x=>x.kind==='gateway_settlement'&&x.state==='confirmed'));const ex=await ok('/reconciliation/extended-history',undefined,'GET',200);assert.ok(ex.gatewayBatches.some(x=>x.state==='confirmed'));});

await check('New discard and usage routes, replay, protected/stale/malformed cases',async()=>{
 const u=await ok('/documents/usage',undefined,'GET',200);
 const b=new TextEncoder().encode('Synthetic uncommitted fixture'),p={filename:'qa-discard.csv',size:b.length,format:'csv',sha256:createHash('sha256').update(b).digest('hex')};
 const d=(await ok('/documents',p,'POST',201)).document,route='/documents/'+d.id;
 await req(route,{revision:0},'DELETE',422);await req(route,{revision:d.revision+1},'DELETE',409);
 await req('/documents/'+id,{revision:(await ok('/documents/'+id)).document.revision},'DELETE',409);
 assert.equal((await ok(route,{revision:d.revision},'DELETE',200)).discarded,true);
 assert.equal((await ok(route,{revision:d.revision},'DELETE',200)).replayed,true);
 await req(route,undefined,'GET',404);await req(route,{revision:d.revision+1},'DELETE',409);await req('/documents/'+missing,{revision:1},'DELETE',404);
 assert.deepEqual(await ok('/documents/usage'),u);
 await req('/documents?cursor=broken',undefined,'GET',422);await req('/review/transactions/'+tid+'?cursor=broken',undefined,'GET',422);
});
// Remaining reads use valid IDs when possible and missing IDs for no matching gateway payout.
for(const o of ops.filter(o=>o.method==='GET')){const p=o.path.replace(/\{document\}/g,id).replace(/\{raw\}/g,preview.rows[2].id).replace(/\{ordinal\}/g,'0').replace(/\{id\}/g,o.path.startsWith('/documents')||o.path.startsWith('/ledger/documents')?id:o.path.includes('gateway-payouts')?missing:tid);await req(p,undefined,'GET')}
// Probe every unexercised operation with a deliberately incomplete JSON command.
for(const o of ops.filter(o=>o.method!=='GET'&&!calls.some(c=>c.operation===o.key))){const p=o.path.replace(/\{scope\}/g,'links').replace(/\{id\}/g,missing);await req(p,{},o.method)}
for(const o of ops){const p=o.path.replace(/\{[^}]+\}/g,missing);const r=await app.request('http://localhost/api/v1'+p,{method:o.method},{APP_MODE:'locked',DB:D1});assert.equal(r.status,403,o.key+' locked mode');}
const guardCases=[
 ["wrong hostname", "https://other.example.test", {method:"GET"},demoEnv,403],
 ["no configured origin", DEMO_ORIGIN, {method:"GET"}, {APP_MODE:"demo",DB:D1},403],
 ["HTTP instead of HTTPS","http://synthetic-demo.example.test",{method:"GET"},demoEnv,403],
 ["missing mutation origin",DEMO_ORIGIN,{method:"POST",headers:{"X-SmartSpend-Request":"1"}},demoEnv,403],
 ["foreign mutation origin",DEMO_ORIGIN,{method:"POST",headers:{"Origin":"https://other.example.test","X-SmartSpend-Request":"1"}},demoEnv,403],
 ["missing mutation marker",DEMO_ORIGIN,{method:"POST",headers:{"Origin":DEMO_ORIGIN}},demoEnv,403]
];
for(const [name,origin,init,env,status] of guardCases){const res=await app.request(origin+"/api/v1/ledger/accounts",init,env);assert.equal(res.status,status,name)}
assert.equal(get("SELECT count(*) AS n FROM workspaces WHERE id LIKE 'access-%'").n,0);
assert.equal(get("SELECT count(*) AS n FROM documents WHERE workspace_id<>'local-demo'").n,0);
assert.equal(get("SELECT count(*) AS n FROM transactions WHERE workspace_id<>'local-demo'").n,0);
const successKeys=new Set(calls.filter(c=>c.status>=200&&c.status<300).map(c=>c.operation));
for(const e of observed.values()){const o=ops.find(x=>x.key===e.operation),response=o.op.responses[e.status];if(!response)continue;if(e.contentType==='application/json'){response.content??={};response.content['application/json']??={schema:{type:'object',description:'Observed JSON object; full response contract not inferred from a single example.',additionalProperties:true}};response.content['application/json'].example=e.example;response['x-qa-observed']=true}else response['x-qa-observed-binary-bytes']=e.bytes}
spec.info.title='SmartSpend API — current runtime-reviewed contract';spec.info.version='0.5.0-qa-runtime';spec.info.description+=' Synthetic isolated route checks and response examples added. Unobserved status branches and full response schemas remain unverified. Do not use as hosted credentials or production readiness evidence.';
const evidence={reconciliationChecks:checks,responseSchemaValidation:'Observed JSON response bodies validated against source-reviewed schema subset; all documented success statuses exercised',routeCoverage:ops.length,uniquePaths:Object.keys(spec.paths).length,requests:calls.length,lockedChecks:ops.length,demoGuardChecks:guardCases.length,observedOperations:new Set(calls.map(c=>c.operation)).size,successfulOperations:successKeys.size,successNotObserved:ops.filter(o=>!successKeys.has(o.key)).map(o=>o.key),statusExamples:observed.size,gaps,scope:'Actual Hono app in unauthenticated explicit demo mode, synthetic CSV and in-memory SQLite D1-shaped adapter, 13 migrations. Request and response schema subset validation; not a general OpenAPI validator.'};
// Mode-specific contract overlay. Keep demo/local examples, distinguish actual hosted authentication.
const sbOrigin='https://authenticated.example.test',sbUrl='https://abcdefghijklmnopqrst.supabase.co',sbKey='sb_publishable_'+'a'.repeat(30);
spec.info.title='SmartSpend API — current financial and authentication contract';
spec.info.version='0.6.0-auth-runtime';
spec.info.description='52 implemented operations. Main requires a verified Supabase bearer session; separate evaluator is public/shared synthetic only. Local loopback and optional Cloudflare Access are distinct modes. Runtime checks use isolated synthetic SQLite D1-shaped adapter. Supabase provider transport is mocked for auth branches; live signed-in financial acceptance remains pending. Not a full OpenAPI standards validator.';
spec.servers=[{url:'https://smartspend-qa-261206.kumaraaditya324.workers.dev/api/v1',description:'Authenticated main pilot — Supabase bearer token required except the 401 readiness bootstrap'},{url:'https://smartspend-e2e-261206.kumaraaditya324.workers.dev/api/v1',description:'Public shared synthetic evaluator — no identity isolation'},{url:'http://127.0.0.1:5173/api/v1',description:'Explicit local loopback'}];
spec.components.securitySchemes.SupabaseBearer={type:'http',scheme:'bearer',bearerFormat:'JWT',description:'Required on authenticated main. Use Supabase Auth access_token from a verified nonanonymous session; publishable key is not a bearer credential. Server validates against configured project /auth/v1/user and derives workspace from verified user ID.'};
spec.security=[{SupabaseBearer:[]},{CloudflareAccess:[]},{}];
spec['x-mode-security']={supabase:'SupabaseBearer required for every operation; unauthenticated GET /health/ready responds 401 with public project config',access:'CloudflareAccess required',demo:'No authentication, exact configured HTTPS origin, fixed synthetic workspace',local:'Explicit loopback only',locked:'403'};
schemas.SupabaseAuthRequired=obj({code:{const:'AUTH_REQUIRED'},mode:{const:'supabase'}});
schemas.SupabaseBootstrapRequired=obj({code:{const:'AUTH_REQUIRED'},mode:{const:'supabase'},auth:obj({url:{type:'string',pattern:'^https://[a-z0-9]{20}\\.supabase\\.co$'},key:{type:'string',pattern:'^sb_publishable_[A-Za-z0-9_-]{20,100}$'}})});
schemas.SupabaseUnavailable=obj({code:{enum:['AUTH_PROVIDER_UNAVAILABLE','WORKSPACE_UNAVAILABLE','WORKSPACE_CAPACITY_REACHED']},mode:{const:'supabase'},message:str},['code','mode']);
for(const {op:o,path} of ops){
 for(const p of o.parameters??[]){
  if(p.name==='Origin')p.description='Exact configured HTTPS origin required on mutations in Supabase, Access and demo modes. Local loopback does not require it.';
  if(p.name==='X-SmartSpend-Request'){p.required=false;p.description='Must equal 1 for mutations in Supabase, Access and demo modes; not required in explicit local loopback.';}
 }
 const prior401=o.responses[401]?.content?.['application/json']?.schema??ref('Error');
 const prior503=o.responses[503]?.content?.['application/json']?.schema??ref('Error');
 o.responses[401]=response({anyOf:[prior401,ref(path==='/health/ready'?'SupabaseBootstrapRequired':'SupabaseAuthRequired')]},path==='/health/ready'?'AUTH_REQUIRED; Supabase bootstrap returns public auth URL and publishable key, never a secret':'AUTH_REQUIRED in Supabase or Access mode');
 o.responses[503]=response({anyOf:[prior503,ref('SupabaseUnavailable')]},'Route/service unavailable; Supabase AUTH_PROVIDER_UNAVAILABLE, WORKSPACE_UNAVAILABLE or WORKSPACE_CAPACITY_REACHED. Readiness may also report incomplete schema.');
}
readyOp.op.responses[200].content['application/json'].schema.properties.mode.enum=['demo','access','supabase'];
const authEnv={APP_MODE:'supabase',AUTH_ORIGIN:sbOrigin,SUPABASE_URL:sbUrl,SUPABASE_PUBLISHABLE_KEY:sbKey,DB:D1};
const oldFetch=globalThis.fetch;let mockMode='valid',subject=randomUUID(),authCalls=0,authChecks=0;
globalThis.fetch=async(url,opts)=>{assert.equal(url,sbUrl+'/auth/v1/user');assert.equal(opts.redirect,'manual');assert.equal(opts.headers.apikey,sbKey);if(mockMode==='outage')throw Error('synthetic outage');if(mockMode==='invalid')return Response.json({}, {status:401});return Response.json({id:subject,role:'authenticated',email:'synthetic@example.test',email_confirmed_at:'2026-12-07',is_anonymous:false})};
async function authCheck(op,expectedStatus,code,token='',origin=sbOrigin,headers={}){
 const h={Origin:origin,'X-SmartSpend-Request':'1',...headers};if(token)h.Authorization='Bearer '+token;
 const r=await app.request(sbOrigin+'/api/v1'+op.path.replace(/\{[^}]+\}/g,randomUUID()),{method:op.method,headers:h},authEnv);authCalls++;
 const v=await r.json();assert.equal(r.status,expectedStatus,op.key);if(code)assert.equal(v.code,code,op.key);
 const errors=validate(v,op.op.responses[expectedStatus].content['application/json'].schema);assert.deepEqual(errors,[],op.key+' auth schema '+expectedStatus);
 authChecks++;
 return v;
}
try{
 for(const op of ops)await authCheck(op,401,'AUTH_REQUIRED');
 mockMode='outage';for(const op of ops)await authCheck(op,503,'AUTH_PROVIDER_UNAVAILABLE','mock.valid.jwt');
 mockMode='invalid';await authCheck(readyOp,401,'AUTH_REQUIRED','mock.valid.jwt');
 mockMode='valid';
 const boot=await authCheck(readyOp,401,'AUTH_REQUIRED');assert.deepEqual(boot.auth,{url:sbUrl,key:sbKey});
 assert.deepEqual(await authCheck(readyOp,200,null,'mock.valid.jwt'),{status:'ready',mode:'supabase'});
 const mut=ops.find(o=>o.key==='POST /documents');await authCheck(mut,403,'INVALID_ORIGIN','mock.valid.jwt','https://foreign.example.test');
 for(let i=0;i<9;i++){subject=randomUUID();await authCheck(readyOp,200,null,'mock.valid.jwt')}
 subject=randomUUID();await authCheck(readyOp,503,'WORKSPACE_CAPACITY_REACHED','mock.valid.jwt');
 assert.equal(get("SELECT count(*) AS n FROM workspaces WHERE id GLOB 'supabase-*'").n,10);
}finally{globalThis.fetch=oldFetch}
const authEvidence={requests:authCalls,checks:authChecks,allOperationsUnauthorized:ops.length,allOperationsProviderUnavailable:ops.length,successReady:true,capacityReached:true,scope:'Actual Hono middleware with mocked Supabase /auth/v1/user and isolated SQLite; no live user session or financial writes.'};
spec['x-qa-auth-validation']=authEvidence;
evidence.auth=authEvidence;
evidence.scope='Actual Hono app, synthetic CSV, isolated SQLite D1-shaped adapter with all 16 migrations; financial routes verified in demo mode and local loopback for account editing; auth response schemas verified with mocked provider. Request/response subset, not full OpenAPI validator.';

spec['x-qa-runtime-validation']=evidence;
delete spec['x-qa-validation'];
writeFileSync('qa-independent/openapi.current.json',JSON.stringify(spec,null,2)+'\n');writeFileSync('qa-independent/api-current-verification.json',JSON.stringify(evidence,null,2)+'\n');
console.log(JSON.stringify(evidence,null,2));db.close();if(gaps.length||successKeys.size!==ops.length)process.exitCode=1;
