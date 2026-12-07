import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e}}});
const {default:app}=await import('../worker/index.ts');
const files=readdirSync('migrations').filter(n=>/^\d{4}_.*\.sql$/.test(n)).sort();
const make=()=>{const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');return db};
const adapter=db=>({prepare(q){const stmt=a=>({q,a,all:async()=>({results:db.prepare(q).all(...a)}),first:async()=>db.prepare(q).get(...a)??null,run:async()=>({meta:{changes:Number(db.prepare(q).run(...a).changes)}})});return {...stmt([]),bind:(...a)=>stmt(a.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x))}},async batch(ss){db.exec('BEGIN');try{const r=ss.map(({q,a})=>/^\s*(SELECT|WITH)\b/i.test(q)?{results:db.prepare(q).all(...a)}:{meta:{changes:Number(db.prepare(q).run(...a).changes)}});db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}});
const db=make();let count=0;
async function request(path,data,status=200,method=data===undefined?'GET':'POST',database=db){
 const headers={'X-SmartSpend-Request':'1'},init={method,headers};if(data!==undefined){if(data instanceof Uint8Array)init.body=data;else{headers['Content-Type']='application/json';init.body=JSON.stringify(data)}}
 const r=await app.request('http://localhost/api/v1'+path,init,{APP_MODE:'local',DB:adapter(database)});const value=await r.json();assert.equal(r.status,status,path+' '+JSON.stringify(value));return value
}
for(const f of files){db.exec(readFileSync('migrations/'+f,'utf8'));await request('/health/ready',undefined,f===files.at(-1)?200:503);count++}
assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
const account=randomUUID();
await request('/ledger/accounts',{id:account,name:'Review test bank',institution:'Synthetic',type:'bank',currency:'INR',ownerConfirmed:true},201);
async function upload(name,rows,balances=false){
 const bytes=new TextEncoder().encode(rows.map(r=>r.join(',')).join('\n')),sha256=createHash('sha256').update(bytes).digest('hex');
 const {document}=await request('/documents',{filename:name+'.csv',size:bytes.length,format:'csv',sha256},201);
 const path='/documents/'+document.id,l='/ledger'+path;
 await request(path+'/chunks/0',bytes,201,'PUT');await request(path+'/finalize',undefined,200,'POST');
 await request(path+'/staging',rows.map((cells,i)=>({locator:{kind:'csv',record:i+1,offset:i,end:i+1},cells,issues:[]})));
 await request(path+'/staging/complete',{count:rows.length});
 const p=await request(path+'/preview');
 await request(l+'/mapping',{revision:p.document.revision,config:{accountId:account,headerId:p.rows[0].id,date:0,description:1,mode:'signed',amount:2,dateOrder:'ISO',grouping:'none',signedConvention:'outflow-negative',order:'oldest-first',...(balances?{opening:'1000',closing:'900'}:{})}},201);
 await request(l+'/normalize',{version:1});const done=await request(l+'/normalize',{version:1});return {id:document.id,path,l,rows:p.rows,done};
}
const d=await upload('review',[['Date','Description','Amount'],['2026-11-01','Purchase','-100'],['bad date','Invalid source','-20']]);
let q=await request('/review/queue');assert.equal(q.rows.length,2);count++;
const raw=d.rows[2].id,orig=db.prepare('SELECT raw_json FROM raw_transactions WHERE id=?').get(raw).raw_json;
const approved=await request(d.l+'/approve',{version:1,rawId:d.rows[1].id,type:'purchase',reason:'Verified evidence'},201);
const corrected={id:randomUUID(),documentId:d.id,rawId:raw,version:1,date:'2026-11-02',description:'Corrected source',amount:'-20.00',type:'purchase',reason:'Confirmed original statement'};
const c=await request('/review/sources/correct',corrected,201);await request('/review/sources/correct',corrected);await request('/review/sources/correct',{...corrected,id:randomUUID()},409);
assert.equal(db.prepare('SELECT raw_json FROM raw_transactions WHERE id=?').get(raw).raw_json,orig);
assert.equal(db.prepare('SELECT disposition FROM normalized_rows WHERE raw_id=?').get(raw).disposition,'invalid');
assert.equal((await request(d.path)).document.status,'committed');assert.equal((await request('/review/queue')).rows.length,0);count++;
const t=await request('/review/transactions/'+approved.transactionId);
const edit={id:randomUUID(),revision:t.transaction.revision,date:'2026-11-01',description:'Reviewed purchase',amount:'-105.25',type:'purchase',paymentMethod:'UPI',reason:'Checked source amount'};
const endpoint='/review/transactions/'+approved.transactionId+'/correct';
await request(endpoint,edit,201);await request(endpoint,edit);await request(endpoint,{...edit,id:randomUUID()},409);
const after=await request('/review/transactions/'+approved.transactionId);assert.equal(after.transaction.description,'Purchase');assert.equal(after.transaction.effective_description,'Reviewed purchase');assert.equal(after.transaction.amount,'-105.25');assert.equal(after.audit.filter(a=>a.action==='correct').length,1);
const s=await request('/analytics/summary');assert.equal(s.summary.netExpense,'125.25');assert.equal(s.review.pending,0);assert.equal(s.review.invalid,0);count++;
await request(endpoint,{...edit,id:randomUUID(),revision:after.transaction.revision,amount:'10'},422);count++;
const b=await upload('balanced',[['Date','Description','Amount'],['2026-12-01','Balanced','-100']],true);assert.equal(b.done.balance.status,'passed');
const bt=await request(b.l+'/approve',{version:1,rawId:b.rows[1].id,type:'purchase',reason:'Verified balance'},201);
await request('/review/transactions/'+bt.transactionId+'/correct',{...edit,id:randomUUID(),revision:1,date:'2026-12-01',amount:'-99'},409);count++;
const overlap=await upload('overlap',[['Date','Description','Amount'],['2026-11-01','Overlap','-105.25']]);
await request('/reconciliation/overlaps',{id:randomUUID(),documentId:overlap.id,version:1,rawId:overlap.rows[1].id,transactionId:approved.transactionId,transactionRevision:2,decision:'duplicate',reason:'Confirmed source duplicate'},201);
await request(endpoint,{...edit,id:randomUUID(),revision:2,amount:'-106'},409);count++;
assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
console.log(JSON.stringify({checksPassed:count,migrations:files.length,scope:'Actual Hono API, isolated SQLite D1 adapter, readiness, source correction, replay, audit, exact totals, balance and overlap guards'},null,2));db.close();
