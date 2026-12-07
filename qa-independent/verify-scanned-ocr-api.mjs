// Run verify-scanned-ocr.mjs first: use its actual OCR output and exact source PDF.
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {registerHooks} from "node:module";
import {createHash,randomUUID} from "node:crypto";
import assert from "node:assert/strict";
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith(".")&&!/\.[a-z]+$/i.test(s))return next(s+".ts",c);throw e}}});
const {default:app}=await import("../worker/index.ts");
const bytes=new Uint8Array(readFileSync("release/ocr-check/scanned.pdf"));
const evidence=JSON.parse(readFileSync("release/ocr-check/scanned.json","utf8")).rows;
const hash=createHash("sha256").update(bytes).digest("hex");
const origin="http://127.0.0.1:5173";
function setup(){
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 for(const file of readdirSync("migrations").filter(f=>/^\d{4}_.*\.sql$/.test(f)).sort())db.exec(readFileSync("migrations/"+file,"utf8"));
 const DB={prepare(q){const stmt=a=>({q,a,all:async()=>({results:db.prepare(q).all(...a)}),first:async()=>db.prepare(q).get(...a)??null,run:async()=>({meta:{changes:Number(db.prepare(q).run(...a).changes)}})});return {...stmt([]),bind:(...a)=>stmt(a.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x))}},async batch(ss){db.exec("BEGIN");try{const r=ss.map(({q,a})=>/^\s*(SELECT|WITH)\b/i.test(q)?{results:db.prepare(q).all(...a)}:{meta:{changes:Number(db.prepare(q).run(...a).changes)}});db.exec("COMMIT");return r}catch(e){db.exec("ROLLBACK");throw e}}};
 return {db,env:{DB,APP_MODE:"local"}};
}
for(const low of [false,true]){
 const {db,env}=setup();let requests=0;
 async function req(path,data,status=200,method=data===undefined?"GET":"POST",binary=false){
  const headers={"X-SmartSpend-Request":"1",Origin:origin};const opts={method,headers};
  if(data!==undefined){if(data instanceof Uint8Array)opts.body=data;else{headers["Content-Type"]="application/json";opts.body=JSON.stringify(data)}}
  const r=await app.request(origin+"/api/v1"+path,opts,env);requests++;assert.equal(r.status,status,path+" "+(r.status!==status?await r.clone().text():""));return binary?new Uint8Array(await r.arrayBuffer()):r.json();
 }
 try{
  const accountId=randomUUID();
  await req("/ledger/accounts",{id:accountId,name:"Synthetic scanned account",institution:"Test bank",type:"bank",currency:"INR",ownerConfirmed:true},201);
  const init=await req("/documents",{filename:"scanned.pdf",size:bytes.length,format:"pdf",sha256:hash},201),path="/documents/"+init.document.id;
  for(let i=0;i<Math.ceil(bytes.length/131072);i++)await req(path+"/chunks/"+i,bytes.slice(i*131072,(i+1)*131072),201,"PUT");
  await req(path+"/finalize",undefined,200,"POST");
  const rows=structuredClone(evidence);
  if(low)rows[2].issues=["OCR source: minimum word confidence 82.0%","OCR low confidence: compare every field with original"];
  await req(path+"/staging",rows);await req(path+"/staging/complete",{count:rows.length});
  const preview=await req(path+"/preview");assert.deepEqual(preview.rows.map(({locator,cells,positions,issues})=>({locator,cells,positions,issues})),rows);
  const retry=await req("/documents",{filename:"scanned.pdf",size:bytes.length,format:"pdf",sha256:hash});assert.equal(retry.document.id,init.document.id);
  await req("/ledger"+path+"/mapping",{revision:preview.document.revision,config:{accountId,headerId:preview.rows[0].id,date:0,description:1,mode:"split",debit:2,credit:3,balance:4,reference:5,dateOrder:"ISO",grouping:"none",signedConvention:"outflow-negative",order:"oldest-first",opening:"1000.00",closing:"5750.00"}},201);
  await req("/ledger"+path+"/normalize",{version:1});const complete=await req("/ledger"+path+"/normalize",{version:1});assert.equal(complete.done,true);
  const result=await req("/ledger"+path+"/normalized");assert.equal(result.balance.status,low?"incomplete":"passed");
  const before=await req("/analytics/summary");assert.equal(before.summary.count,0);
  if(low){
   assert.equal(result.rows.filter(r=>r.disposition==="invalid").length,1);assert.match(result.rows.find(r=>r.disposition==="invalid").reason,/OCR low confidence/);
   await req("/ledger"+path+"/approve",{version:1,rawId:preview.rows[2].id,type:"purchase",reason:"Attempt invalid OCR approval"},409);
   assert.equal((await req("/analytics/summary")).summary.count,0);
  }else{
   assert.deepEqual(result.rows.filter(r=>r.disposition==="candidate").map(r=>r.amount),["5000.00","-250.00"]);
   for(const [i,type] of [[1,"income"],[2,"purchase"]])await req("/ledger"+path+"/approve",{version:1,rawId:preview.rows[i].id,type,reason:"Compared against original scanned statement"},201);
   const s=await req("/analytics/summary");assert.equal(s.summary.count,2);assert.equal(s.summary.income,"5000.00");assert.equal(s.summary.netExpense,"250.00");
   const original=[];for(let i=0;i<Math.ceil(bytes.length/131072);i++)original.push(await req(path+"/chunks/"+i,undefined,200,"GET",true));
   assert.equal(createHash("sha256").update(Buffer.concat(original)).digest("hex"),hash);
  }
  assert.equal(db.prepare("PRAGMA integrity_check").get().integrity_check,"ok");assert.equal(db.prepare("PRAGMA foreign_key_check").all().length,0);
  console.log(JSON.stringify({scenario:low?"simulated low-confidence OCR review guard":"actual OCR PDF ingestion through Hono and SQLite",requests,status:result.balance.status,pass:true}));
 }finally{db.close()}
}
