import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {registerHooks} from 'node:module';
import Papa from 'papaparse';
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e}}});
const {default:app}=await import('../worker/index.ts');
const {parseMinor,formatMinor,toD1Amount,CURRENCY_EXPONENTS}=await import('../shared/money.ts');
const {sourceMoney}=await import('../shared/normalization.ts');
const {exportCsv}=await import('../shared/export.ts');
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
const migrations=readdirSync('migrations').filter(n=>/^\d{4}_.*\.sql$/.test(n)).sort();for(const f of migrations)db.exec(readFileSync('migrations/'+f,'utf8'));
const W='local-demo',all=(q,...a)=>db.prepare(q).all(...a),get=(q,...a)=>db.prepare(q).get(...a),run=(q,...a)=>db.prepare(q).run(...a);
const adapter={prepare(q){const st=a=>({q,a,all:async()=>({results:all(q,...a)}),first:async()=>get(q,...a)??null,run:async()=>({meta:{changes:Number(run(q,...a).changes)}})});return {...st([]),bind:(...a)=>st(a)}},async batch(ss){db.exec('BEGIN');try{const r=ss.map(({q,a})=>({results:all(q,...a)}));db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}};
const expected={INR:2,USD:2,EUR:2,GBP:2,AUD:2,CAD:2,SGD:2,AED:2,CHF:2,CNY:2,HKD:2,JPY:0,KRW:0,KWD:3,BHD:3,OMR:3};
const decimal=(n,e)=>{const x=BigInt(n),a=x<0n?-x:x,d=10n**BigInt(e);return (x<0n?'-':'')+String(a/d)+(e?'.'+String(a%d).padStart(e,'0'):'')};
const checks=[],data={},accounts={};let calls=0;
async function test(name,fn){try{await fn();checks.push({name,status:'PASS'})}catch(e){checks.push({name,status:'FAIL',detail:e.message})}}
async function request(path,p={}){calls++;const r=await app.request('http://localhost/api/v1/analytics/'+path+'?'+new URLSearchParams(p),{}, {APP_MODE:'local',DB:adapter});return {status:r.status,body:await r.json()}}
async function api(path,p){const r=await request(path,p);assert.equal(r.status,200,JSON.stringify(r.body));return r.body}
await test('supported exponent registry agrees with SQLite',()=>{assert.deepEqual({...CURRENCY_EXPONENTS},expected);assert.deepEqual(Object.fromEntries(all('SELECT code,exponent FROM currencies').map(r=>[r.code,r.exponent])),expected)});
const addAccount=(cur)=>{const id=randomUUID();run("INSERT INTO accounts(workspace_id,id,institution,name,type,currency,owner_confirmed) VALUES(?,?,'Synthetic','Same label','bank',?,1)",W,id,cur);return id};
const add=(a,c,type,amount,category,description,date='2026-11-15')=>run("INSERT INTO transactions(workspace_id,id,account_id,transaction_date,description,amount_minor,currency,type,payment_method,review_status,category_id) VALUES(?,?,?,?,?,?,?,?,'unknown','approved',?)",W,randomUUID(),a,date,description,amount,c,type,category);
for(const [cur,e] of Object.entries(expected)){
 const a=addAccount(cur),b=addAccount(cur);accounts[cur]=[a,b];
 add(a,cur,'purchase',-12345,'shopping','Synthetic purchase','2026-10-31');
 add(a,cur,'purchase_refund',345,'shopping','Synthetic unmatched refund','2026-11-01');
 add(a,cur,'income',20000,'income','Synthetic salary');
 add(a,cur,'internal_transfer',-400,'transfers','Reviewed neutral movement');
 add(b,cur,'purchase',-1,null,'Café ÉTOILE');
 await test(cur+' decimal parsing, normalization and limits',()=>{for(const n of [-100000000000n,-12345n,-1n,0n,1n,12345n,100000000000n]){const d=decimal(n,e);assert.equal(parseMinor(d,cur),n);assert.equal(formatMinor(n,cur),d);assert.equal(sourceMoney(d,cur,'none'),n)}assert.throws(()=>parseMinor('1.'+'0'.repeat(e)+'1',cur));assert.throws(()=>parseMinor(decimal(100000000001n,e),cur));assert.throws(()=>toD1Amount(0n));assert.equal(toD1Amount(100000000000n),100000000000)});
 await test(cur+' exact summary, contributors and CSV values',async()=>{const s=await api('summary',{currency:cur});const m=s.summary;assert.equal(m.count,5);for(const [k,n] of Object.entries({gross:12346,refunds:345,netExpense:12001,income:20000,surplus:7999,cashOutflow:0}))assert.equal(m[k],decimal(n,e),k);assert.equal(m.neutral_legs,1);const p=await api('transactions',{currency:cur,version:s.version});assert.equal(p.rows.length,5);assert.ok(p.rows.every(r=>r.currency===cur));assert.equal(p.rows.reduce((n,r)=>n+parseMinor(r.netExpense,cur),0n),12001n);const csv=Papa.parse(exportCsv(p.rows,s.version,'currency='+cur),{header:true});assert.equal(csv.errors.length,0);assert.equal(csv.data.length,5);assert.equal(csv.data.reduce((n,r)=>n+parseMinor(r['Scoped net expense'],cur),0n),12001n);assert.ok(csv.data.every(r=>r.Currency===cur&&r['Report filters']==='currency='+cur));data[cur]={gross:m.gross,netExpense:m.netExpense,income:m.income,surplus:m.surplus}});
}
await test('unsupported currency fails validation',async()=>assert.equal((await request('summary',{currency:'ZZZ'})).status,422));
await test('JPY account cannot enter INR report',async()=>assert.equal((await api('summary',{currency:'INR',account:accounts.JPY[0]})).summary.count,0));
await test('duplicate account names remain separate groups',async()=>{const s=await api('summary',{currency:'INR',dimension:'account'});assert.equal(s.breakdown.length,2);assert.equal(new Set(s.breakdown.map(r=>r.key)).size,2);assert.ok(s.breakdown.every(r=>r.label==='Same label'))});
await test('uncategorized filter includes null category',async()=>{const s=await api('summary',{currency:'KWD',category:'uncategorized'});assert.equal(s.summary.count,1);assert.equal(s.summary.netExpense,'0.001')});
await test('negative refund-only date/category slice',async()=>{const s=await api('summary',{currency:'JPY',category:'shopping',from:'2026-11-01',to:'2026-11-01'});assert.equal(s.summary.netExpense,'-345');assert.equal(s.summary.count,1);assert.equal(s.breakdown[0].netExpense,'-345')});
await test('non-ASCII case-insensitive narration search',async()=>{const s=await api('summary',{currency:'EUR',q:'café étoile'});assert.equal(s.summary.count,1,'Case-insensitive Unicode search failed; expected Café ÉTOILE')});
await test('exact non-ASCII narration search',async()=>assert.equal((await api('summary',{currency:'EUR',q:'Café ÉTOILE'})).summary.count,1));
await test('foreign keys intact',()=>assert.equal(all('PRAGMA foreign_key_check').length,0));
console.log(JSON.stringify({migrations:migrations.length,rows:get('SELECT count(*) n FROM transactions').n,requests:calls,currencies:Object.keys(data).length,examples:{INR:data.INR,JPY:data.JPY,KWD:data.KWD},checks:checks.length,passed:checks.filter(c=>c.status==='PASS').length,failures:checks.filter(c=>c.status==='FAIL'),scope:'Synthetic directly seeded ledger; actual analytics, canonical money/normalization and CSV serialization; no browser or cloud'},null,2));db.close();if(checks.some(c=>c.status==='FAIL'))process.exitCode=1;
