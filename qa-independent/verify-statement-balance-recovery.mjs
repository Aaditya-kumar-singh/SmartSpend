// Reconstruct the user's pasted extracted rows, not their private original file.
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {registerHooks} from "node:module";
import {createHash,randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {PDFDocument,StandardFonts} from "pdf-lib";
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith(".")&&!/\.[a-z]+$/i.test(s))return next(s+".ts",c);throw e}}});
const {default:app}=await import("../worker/index.ts");
const cells=[["Synthetic bank statement"],["SMARTSPEND DEMO"],["Not issued by a bank"],["Demo current account"],["Account DEMO-0001"],["Opening balance","Total debit","Total credit","Closing balance"],["10000.00","25178.50","45499.00","30320.50"],["Date","Description","Debit","Credit","Balance","Reference"],
["2026-11-01","Salary credit","0.00","45000.00","55000.00","DEMO001"],["2026-11-02","Rent payment","12000.00","0.00","43000.00","DEMO002"],["2026-11-03","UPI grocery store","1850.50","0.00","41149.50","DEMO003"],["2026-11-04","Electricity bill","1250.00","0.00","39899.50","DEMO004"],["2026-11-05","Online shopping","2499.00","0.00","37400.50","DEMO005"],["2026-11-06","Fuel station","1500.00","0.00","35900.50","DEMO006"],["2026-11-07","Restaurant payment","780.00","0.00","35120.50","DEMO007"],["2026-11-08","Own savings transfer","5000.00","0.00","30120.50","DEMO008"],["2026-11-09","Shopping refund","0.00","499.00","30619.50","DEMO009"],["2026-11-10","Mobile recharge","299.00","0.00","30320.50","DEMO010"]];
const pdf=await PDFDocument.create(),page=pdf.addPage([800,800]),font=await pdf.embedFont(StandardFonts.Helvetica);
const xs=[20,130,340,450,560,670];
cells.forEach((row,i)=>row.forEach((v,j)=>page.drawText(v,{x:xs[j],y:750-i*30,font,size:10})));
const bytes=await pdf.save(),hash=createHash("sha256").update(bytes).digest("hex");
const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
for(const f of readdirSync("migrations").filter(f=>/^\d{4}_.*\.sql$/.test(f)).sort())db.exec(readFileSync("migrations/"+f,"utf8"));
const DB={prepare(q){const stmt=a=>({q,a,all:async()=>({results:db.prepare(q).all(...a)}),first:async()=>db.prepare(q).get(...a)??null,run:async()=>({meta:{changes:Number(db.prepare(q).run(...a).changes)}})});return {...stmt([]),bind:(...a)=>stmt(a.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x))}},async batch(ss){db.exec("BEGIN");try{const r=ss.map(({q,a})=>/^\s*(SELECT|WITH)\b/i.test(q)?{results:db.prepare(q).all(...a)}:{meta:{changes:Number(db.prepare(q).run(...a).changes)}});db.exec("COMMIT");return r}catch(e){db.exec("ROLLBACK");throw e}}};
const env={DB,APP_MODE:"local"},origin="http://127.0.0.1:5173";let requests=0;
async function req(path,data,status=200,method=data===undefined?"GET":"POST"){
 const headers={"X-SmartSpend-Request":"1",Origin:origin},opts={method,headers};
 if(data!==undefined){if(data instanceof Uint8Array)opts.body=data;else{headers["Content-Type"]="application/json";opts.body=JSON.stringify(data)}}
 const r=await app.request(origin+"/api/v1"+path,opts,env);requests++;assert.equal(r.status,status,path+" "+(r.status!==status?await r.clone().text():""));return r.json();
}
try{
 const bank=randomUUID(),card=randomUUID();
 for(const [id,type] of [[bank,"bank"],[card,"card"]])await req("/ledger/accounts",{id,name:"Demo "+type,institution:"Synthetic",currency:"INR",type,ownerConfirmed:true},201);
 const init=await req("/documents",{filename:"balance-recovery.pdf",size:bytes.length,format:"pdf",sha256:hash},201),path="/documents/"+init.document.id;
 await req(path+"/chunks/0",bytes,201,"PUT");await req(path+"/finalize",undefined,200,"POST");
 const rows=cells.map((c,i)=>({locator:{kind:"pdf",page:1,row:i+1,bbox:[20,748-i*30,760,760-i*30]},cells:c,positions:xs.slice(0,c.length),issues:[]}));
 for(let i=0;i<rows.length;i+=5)await req(path+"/staging",rows.slice(i,i+5));await req(path+"/staging/complete",{count:rows.length});
 const ledger="/ledger"+path;let version=0;
 const base={accountId:bank,date:0,description:1,mode:"split",debit:2,credit:3,balance:4,reference:5,dateOrder:"ISO",grouping:"none",signedConvention:"outflow-negative",order:"oldest-first"};
 async function normalize(config){
  const preview=await req(path+"/preview");const r=await req(ledger+"/mapping",{revision:preview.document.revision,config:{...base,...config,headerId:preview.rows[7].id}},201);version++;assert.equal(r.version,version);
  for(let i=0;i<5;i++){const n=await req(ledger+"/normalize",{version});if(n.done)break;if(i===4)throw Error("Not done")}
  const data=await req(ledger+"/normalized");assert.equal(data.balance.candidates,10);assert.equal(data.balance.invalid,0);assert.equal(data.balance.net,"20320.50");return {data,preview};
 }
 const wrong=await normalize({order:"newest-first"});assert.equal(wrong.data.balance.status,"mismatch");assert.equal(wrong.data.balance.diagnosticCount,9);assert.equal(wrong.data.balance.diagnostics.length,9);assert.ok(wrong.data.balance.diagnostics.every(d=>d.expected!==d.actual&&d.locator.kind==="pdf"));
 await req(ledger+"/approve",{version,rawId:wrong.preview.rows[8].id,type:"income",reason:"Blocked test"},409);
 const wrongCard=await normalize({accountId:card});assert.equal(wrongCard.data.balance.status,"mismatch");assert.equal(wrongCard.data.balance.diagnosticCount,9);
 const right=await normalize({opening:"10000.00",closing:"30320.50"});assert.equal(right.data.balance.status,"passed");assert.equal(right.data.balance.calculatedClosing,"30320.50");
 const before=await req("/analytics/summary");assert.equal(before.summary.count,0);
 const types=["income","purchase","purchase","purchase","purchase","purchase","purchase","internal_transfer","purchase_refund","purchase"];
 for(const [i,type] of types.entries())await req(ledger+"/approve",{version,rawId:right.preview.rows[i+8].id,type,reason:"Verified against synthetic statement"},201);
 const report=await req("/analytics/summary");assert.equal(report.summary.count,10);assert.equal(report.summary.income,"45000.00");assert.equal(report.summary.netExpense,"19679.50");
 assert.equal(db.prepare("PRAGMA integrity_check").get().integrity_check,"ok");assert.equal(db.prepare("PRAGMA foreign_key_check").all().length,0);
 console.log(JSON.stringify({requests,wrongOrder:wrong.data.balance.diagnostics,wrongCard:wrongCard.data.balance.diagnosticCount,correct: right.data.balance,report:report.summary,pass:true}));
}finally{db.close()}
