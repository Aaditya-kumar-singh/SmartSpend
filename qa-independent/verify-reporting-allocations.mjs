import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
for(const f of readdirSync('migrations').filter(n=>/^000[1-9]_.*\.sql$/.test(n)).sort())db.exec(readFileSync('migrations/'+f,'utf8'));
const W='local-demo',run=(q,...a)=>db.prepare(q).run(...a),all=(q,...a)=>db.prepare(q).all(...a),get=(q,...a)=>db.prepare(q).get(...a);
for(const [id,type] of [['bank','bank'],['gateway','gateway']])run("INSERT INTO accounts(workspace_id,id,institution,name,type,currency,owner_confirmed) VALUES(?,?,?, ?,?,'INR',1)",W,id,'Synthetic',id,type);
for(const [id,a,type,amount,cat,date] of [['p1','bank','purchase',-10000,'shopping','2026-10-01'],['p2','bank','purchase',-8000,'food','2026-10-02'],['r','bank','purchase_refund',9000,'others','2026-11-01'],['fee','gateway','gateway_fee',-2000,'charges','2026-11-02']])run("INSERT INTO transactions(workspace_id,id,account_id,transaction_date,description,amount_minor,currency,type,payment_method,review_status,category_id) VALUES(?,?,?,?,?,?,'INR',?,'unknown','approved',?)",W,id,a,date,id,amount,type,cat);
for(const [id,p,n] of [['l1','p1',5000],['l2','p2',3000]])run("INSERT INTO reconciliation_links(workspace_id,id,kind,left_id,right_id,left_revision,right_revision,allocated_minor,reason) VALUES(?,?,'purchase_refund',?,'r',1,1,?,'Synthetic QA')",W,id,p,n);
const alloc=()=>all("SELECT category_id,refund FROM reporting_allocations WHERE workspace_id=? AND id='r' ORDER BY category_id",W).map(r=>[r.category_id,r.refund]);
const checks=[];function test(name,fn){try{fn();checks.push({name,status:'PASS'})}catch(e){checks.push({name,status:'FAIL',detail:e.message})}}
test('split refund inherits original categories; remainder separate',()=>assert.deepEqual(alloc(),[['food',3000],['others',1000],['shopping',5000]]));
test('allocation sum matches refund',()=>assert.equal(get("SELECT sum(refund) n FROM reporting_allocations WHERE id='r'").n,9000));
test('gateway fee included once in expense and separately diagnostic',()=>{const x=get("SELECT gross,merchant_fee FROM reporting_allocations WHERE id='fee'");assert.equal(x.gross,2000);assert.equal(x.merchant_fee,2000)});
test('category allocations equal canonical net',()=>assert.equal(get("SELECT sum(gross-refund-reversal) n FROM reporting_allocations").n,get("SELECT sum(gross_expense_minor-refund_minor-expense_reversal_minor) n FROM ledger_metric_rows").n));
test('undo releases allocated amount into remainder',()=>{run("UPDATE reconciliation_links SET state='reversed',undo_reason='Synthetic undo' WHERE id='l1'");assert.deepEqual(alloc(),[['food',3000],['others',6000]])});
console.log(JSON.stringify({checks,pass:checks.filter(x=>x.status==='PASS').length,total:checks.length},null,2));db.close();if(checks.some(x=>x.status==='FAIL'))process.exitCode=1;
