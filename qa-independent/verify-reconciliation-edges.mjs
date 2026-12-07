// Actual reconciliation command/API regression; only synthetic in-memory database.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e}}});
const {default:app}=await import('../worker/index.ts');
const {parseCsv}=await import('../src/parsers/tabular.ts');
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
for(const f of readdirSync('migrations').filter(n=>/^\d{4}_.*\.sql$/.test(n)).sort())db.exec(readFileSync('migrations/'+f,'utf8'));
const W='local-demo',get=(q,...a)=>db.prepare(q).get(...a),all=(q,...a)=>db.prepare(q).all(...a),run=(q,...a)=>db.prepare(q).run(...a);
const DB={prepare(q){const make=a=>({q,a,all:async()=>({results:all(q,...a)}),first:async()=>get(q,...a)??null,run:async()=>({meta:{changes:Number(run(q,...a).changes)}})});return {...make([]),bind:(...a)=>make(a.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x))}},async batch(ss){db.exec('BEGIN');try{const r=ss.map(({q,a})=>/^\s*(SELECT|WITH)\b/i.test(q)?{results:all(q,...a)}:{meta:{changes:Number(run(q,...a).changes)}});db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}};
let calls=0;const checks=[];
async function raw(p,data,method=data===undefined?'GET':'POST'){calls++;const headers={'X-SmartSpend-Request':'1'},init={method,headers};if(data!==undefined){if(data instanceof Uint8Array)init.body=data;else{headers['Content-Type']='application/json';init.body=JSON.stringify(data)}}const r=await app.request('http://localhost/api/v1'+p,init,{APP_MODE:'local',DB});return {status:r.status,body:await r.json()}}
async function req(p,data,status=200,method){const r=await raw(p,data,method);assert.equal(r.status,status,p+' '+JSON.stringify(r.body));return r.body}
async function test(name,fn){try{await fn();checks.push({name,status:'PASS'})}catch(e){checks.push({name,status:'FAIL',detail:e.message})}}
const accounts={};for(const [name,type,currency] of [['bank','bank','INR'],['other','bank','INR'],['usd','bank','USD'],['card','card','INR']]){const id=randomUUID();await req('/ledger/accounts',{id,name,institution:'Synthetic',type,currency,ownerConfirmed:true},201);accounts[name]=id}
async function upload(account,rows){
 const b=Buffer.from(['Date,Description,Amount,Reference',...rows.map(r=>r.join(','))].join('\n')),hash=createHash('sha256').update(b).digest('hex');
 const {document}=await req('/documents',{filename:'recon.csv',size:b.length,sha256:hash,format:'csv'},201),p='/documents/'+document.id,l='/ledger'+p;
 await req(p+'/chunks/0',b,201,'PUT');await req(p+'/finalize',undefined,200,'POST');const parsed=parseCsv(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 await req(p+'/staging',parsed);await req(p+'/staging/complete',{count:parsed.length});const preview=await req(p+'/preview');
 await req(l+'/mapping',{revision:preview.document.revision,config:{accountId:accounts[account],headerId:preview.rows[0].id,date:0,description:1,mode:'signed',amount:2,reference:3,dateOrder:'ISO',grouping:'none',signedConvention:'outflow-negative',order:'oldest-first'}},201);
 await req(l+'/normalize',{version:1});await req(l+'/normalize',{version:1});
 return {id:document.id,p,l,rows:preview.rows.slice(1)};
}
const approve=async(d,i,type)=>(await req(d.l+'/approve',{version:1,rawId:d.rows[i].id,type,reason:'Synthetic reviewed economic type'},201)).transactionId;
const tx=id=>get('SELECT * FROM transactions WHERE id=?',id),link=(left,right,amount,kind='purchase_refund')=>({id:randomUUID(),kind,leftId:left,rightId:right,leftRevision:tx(left).revision,rightRevision:tx(right).revision,amount,reason:'Synthetic evidence reviewed'});
const post='/reconciliation/links',undo=(scope,id,reason='Synthetic undo')=>req('/reconciliation/'+scope+'/'+id+'/undo',{reason}),candidates=id=>req('/reconciliation/candidates/'+id);
const snap=()=>JSON.stringify({links:all('SELECT * FROM reconciliation_links ORDER BY id'),rev:all('SELECT * FROM reversal_decisions ORDER BY id'),audit:all('SELECT * FROM audit_events ORDER BY id'),usage:all('SELECT * FROM workspace_usage')});
const blocked=async(p,b)=>{const before=snap();await req(p,b,409);assert.equal(snap(),before,'Rejected command mutated state')};
try{
const d=await upload('bank',[['2026-10-01','Purchase A','-100','A'],['2026-10-02','Purchase B','-80','B'],['2026-10-05','Refund R','90','R'],['2026-10-06','Refund S','60','S']]);
const p1=await approve(d,0,'purchase'),p2=await approve(d,1,'purchase'),r=await approve(d,2,'purchase_refund'),s=await approve(d,3,'purchase_refund');
const l1=link(p1,r,'50.00'),l2=link(p2,r,'30.00');
await test('Split refund and idempotent retry keep exactly two links',async()=>{await req(post,l1,201);await req(post,l2,201);await req(post,l1);assert.equal(get("SELECT count(*) n FROM reconciliation_links WHERE state='confirmed'").n,2);assert.equal(get("SELECT sum(allocated_minor) n FROM reconciliation_links WHERE right_id=? AND state='confirmed'",r).n,8000)});
await test('Partial remainder reported exactly on refund and original',async()=>{const c=await candidates(p1);assert.equal(c.anchor.remaining,'50.00');assert.equal(c.matches.find(x=>x.id===r).remaining,'10.00')});
await test('Over-allocation on either leg and changed retry rejected atomically',async()=>{await blocked(post,link(p1,s,'50.01'));await blocked(post,link(p2,r,'10.01'));await blocked(post,{...l1,amount:'49.00'})});
await test('Stale transaction revision rejects allocation atomically',async()=>{await blocked(post,{...link(p1,s,'1.00'),leftRevision:99})});
const revDoc=await upload('bank',[['2026-10-07','Reversal of A','30','REV-A']]);
const revCmd={id:randomUUID(),documentId:revDoc.id,rawId:revDoc.rows[0].id,version:1,originalId:p1,originalRevision:tx(p1).revision,reason:'Synthetic original verified'};let rev;
await test('Partial reversal confirmation consumes shared original cap',async()=>{rev=(await req('/reconciliation/reversals',revCmd,201)).transactionId;await req('/reconciliation/reversals',revCmd);assert.equal(get("SELECT count(*) n FROM reversal_decisions WHERE original_id=? AND state='confirmed'",p1).n,1);await blocked(post,link(p1,s,'20.01'))});
await test('Candidate remaining includes confirmed reversal allocation',async()=>{const c=await candidates(p1);assert.equal(c.anchor.remaining,'20.00','API advertises '+c.anchor.remaining+'; shared cap leaves 20.00')});
const l3=link(p1,s,'20.00');
await test('Exact shared cap accepted, excess rejected',async()=>{await req(post,l3,201);await blocked(post,link(p1,r,'0.01'));assert.equal(get("SELECT sum(allocated_minor) n FROM reconciliation_links WHERE left_id=? AND state='confirmed'",p1).n,7000)});
await test('Undo reversal preserves source, removes metric, and reconfirm reuses ID',async()=>{const before=await req('/analytics/summary?currency=INR');assert.equal(before.summary.reversals,'30.00');await undo('reversals',revCmd.id);await undo('reversals',revCmd.id);assert.equal(tx(rev).review_status,'pending');assert.equal(get('SELECT count(*) n FROM transaction_sources WHERE transaction_id=?',rev).n,1);const after=await req('/analytics/summary?currency=INR');assert.equal(after.summary.reversals,'0.00');const r2=await req('/reconciliation/reversals',{...revCmd,id:randomUUID()},201);assert.equal(r2.transactionId,rev);assert.equal(tx(rev).review_status,'approved')});
await test('Undo refund allocation restores remainder without changing economic total',async()=>{const before=await req('/analytics/summary?currency=INR');await undo('links',l2.id);const after=await req('/analytics/summary?currency=INR');assert.equal(before.summary.netExpense,after.summary.netExpense);assert.equal(candidates instanceof Function,true);assert.equal((await candidates(p2)).matches.find(x=>x.id===r).remaining,'40.00')});
const t=await upload('bank',[['2026-11-01','Transfer out','-250','T']]),o=await upload('other',[['2026-11-01','Transfer in one','250','T1'],['2026-11-02','Transfer in two','250','T2']]),u=await upload('usd',[['2026-11-01','Foreign in','250','T']]);
const left=await approve(t,0,'internal_transfer'),right1=await approve(o,0,'internal_transfer'),right2=await approve(o,1,'internal_transfer'),foreign=await approve(u,0,'internal_transfer');
await test('Competing transfer candidates visible; no automatic allocation',async()=>{const c=await candidates(left);assert.deepEqual(new Set(c.matches.map(x=>x.id)),new Set([right1,right2]));assert.equal(c.anchor.remaining,'250.00')});
await test('Cross-currency transfer rejected without mutation',async()=>await blocked(post,link(left,foreign,'250.00','internal_transfer')));
await test('Parallel competing transfer confirmations admit only one winner',async()=>{const a=link(left,right1,'250.00','internal_transfer'),b=link(left,right2,'250.00','internal_transfer');const rs=await Promise.all([raw(post,a),raw(post,b)]);assert.deepEqual(rs.map(x=>x.status).sort(),[201,409]);assert.equal(get("SELECT count(*) n FROM reconciliation_links WHERE left_id=? AND state='confirmed'",left).n,1)});
const orig=await upload('bank',[['2026-12-01','Genuine purchase','-17','REF1']]),id=await approve(orig,0,'purchase'),over=await upload('bank',[['2026-12-01','Other purchase','-17','REF2']]);
const dec={id:randomUUID(),documentId:over.id,version:1,rawId:over.rows[0].id,transactionId:id,transactionRevision:tx(id).revision,decision:'duplicate',reason:'Synthetic overlap review'};
await test('Reference conflict visible and duplicate blocked',async()=>{const c=await req('/reconciliation/overlaps/'+over.id+'/'+over.rows[0].id);assert.equal(c.matches.find(x=>x.id===id).referenceConflict,true);await blocked('/reconciliation/overlaps',dec)});
await test('Explicit distinct decision preserves genuine repeat',async()=>{await req('/reconciliation/overlaps',{...dec,id:randomUUID(),decision:'distinct'},201);const other=await approve(over,0,'purchase');assert.notEqual(other,id);assert.equal(get('SELECT count(*) n FROM transactions WHERE id IN (?,?)',id,other).n,2)});
await test('Database integrity and exact allocation view totals',()=>{assert.equal(all('PRAGMA foreign_key_check').length,0);assert.equal(get("SELECT sum(gross-refund-reversal) n FROM reporting_allocations WHERE workspace_id=?",W).n,get("SELECT sum(gross_expense_minor-refund_minor-expense_reversal_minor) n FROM ledger_metric_rows WHERE workspace_id=?",W).n)});
console.log(JSON.stringify({checks,calls,pass:checks.filter(x=>x.status==='PASS').length,total:checks.length,scope:'actual API with synthetic in-memory SQLite; simulated contention, not hosted D1'},null,2));if(checks.some(x=>x.status==='FAIL'))process.exitCode=1;
}finally{db.close()}
