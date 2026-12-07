import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {registerHooks} from 'node:module';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e}}});
const {simpleCaseGroups}=await import('../shared/unicode-case-data.ts');
const {literalCaseGlob}=await import('../shared/search.ts');
const {default:app}=await import('../worker/index.ts');
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
for(const f of readdirSync('migrations').filter(n=>/^\d{4}_.*\.sql$/.test(n)).sort())db.exec(readFileSync('migrations/'+f,'utf8'));
const checks=[],test=async(name,f)=>{try{await f();checks.push({name,pass:true})}catch(e){checks.push({name,pass:false,error:e.message})}};
const get=(q,...a)=>db.prepare(q).get(...a),all=(q,...a)=>db.prepare(q).all(...a),run=(q,...a)=>db.prepare(q).run(...a);
const D1={prepare(q){const make=a=>({q,a,all:async()=>({results:all(q,...a)}),first:async()=>get(q,...a)??null});return {...make([]),bind:(...a)=>make(a)}},async batch(ss){return ss.map(({q,a})=>({results:all(q,...a)}))}};
const account=randomUUID(),W='local-demo';
run("INSERT INTO accounts(workspace_id,id,institution,name,type,currency,owner_confirmed) VALUES(?,?,'Synthetic','QA','bank','INR',1)",W,account);
const fixtures=['Café ÉTOILE','Москва','Σίσυφος','Straẞe','A [literal]*? 100%_','Hindi दुकान','𐐀𐐁 test','Kelvin','Café ONLY','Z [literal]XX','Istanbul',"a quote ' text"];
// Explicit synthetic fixture; no real financial records.
for(const [i,desc] of fixtures.entries())run("INSERT INTO transactions(workspace_id,id,account_id,transaction_date,description,amount_minor,currency,type,payment_method,review_status) VALUES(?,?,?,'2026-12-01',?,?,'INR','purchase','unknown','approved')",W,randomUUID(),account,desc,-(i+1)*100);
await test('All 1482 Unicode simple folding classes match each member',()=>{let pairs=0;for(const g of simpleCaseGroups){assert.ok(g.length>=2);for(const a of g)for(const b of g){assert.equal(get("SELECT ? GLOB ? AS yes",String.fromCodePoint(b),literalCaseGlob(String.fromCodePoint(a))).yes,1);pairs++}}assert.ok(pairs>5900)});
await test('Literal glob wildcards and punctuation',()=>{for(const x of ['*','?','[',']','[%]','[literal]*?','%','_',"'",'\\']){assert.equal(get('SELECT ? GLOB ? AS yes','x'+x+'z',literalCaseGlob(x)).yes,1);assert.equal(get('SELECT ? GLOB ? AS yes','unrelated',literalCaseGlob(x)).yes,0)}});
async function api(path,q,status=200){const r=await app.request('http://localhost/api/v1/analytics/'+path+'?'+new URLSearchParams({currency:'INR',q}),{}, {APP_MODE:'local',DB:D1});assert.equal(r.status,status);return r.json()}
for(const [q,count] of [['café étoile',1],['МОСКВА',1],['ΣΊΣΥΦΟΣ',1],['straßE',1],['strasse',0],['[literal]*?',1],['[literal]XX',1],['%_',1],['दुकान',1],['𐐨𐐩',1],['kelvin',1],['é',2],['cafe',0],['*',1],['?',1],['[',2],["' OR 1=1 --",0],['iSTANBUL',1]])await test('Literal search '+q,async()=>{const s=await api('summary',q),r=await api('transactions',q);assert.equal(s.summary.count,count);assert.equal(r.rows.length,count)});
await test('NUL query rejected',async()=>api('summary','\u0000',422));
const result={checks,passed:checks.filter(c=>c.pass).length,total:checks.length,scope:'Actual Hono routes, local SQLite, synthetic fixtures; Unicode 17 simple common casefold; no accent stripping, normalization or multi-character expansions.'};writeFileSync('qa-independent/unicode-search-verification.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));db.close();if(checks.some(c=>!c.pass))process.exitCode=1;