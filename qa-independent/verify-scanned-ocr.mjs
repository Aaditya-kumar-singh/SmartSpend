// Raster-only PDF and mixed PDF acceptance through the real browser parser.
import assert from "node:assert/strict";
import {chromium} from "@playwright/test";
import {createServer} from "vite";
import {PDFDocument,StandardFonts,rgb} from "pdf-lib";
import {mkdir,writeFile} from "node:fs/promises";
const out="release/ocr-check";await mkdir(out,{recursive:true});
const server=await createServer({configFile:false,cacheDir:out+"/vite-cache",server:{host:"127.0.0.1",port:54497,strictPort:false,watch:null},optimizeDeps:{include:["pdfjs-dist","zod"]}});
let browser;const checks=[],external=[],errors=[];
try{
 await server.listen();const url=server.resolvedUrls.local[0],origin=new URL(url).origin;
 browser=await chromium.launch({channel:"chrome",headless:true,args:["--disable-background-networking","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
 const context=await browser.newContext({serviceWorkers:"block"});
 await context.route("**/*",r=>{const u=new URL(r.request().url());if(u.origin!==origin){external.push(u.origin);return r.abort()}if(u.pathname.startsWith("/api/"))return r.abort();return r.continue()});
 const p=await context.newPage();p.on("pageerror",e=>errors.push(e.message));await p.route("**/ocr-test.html",r=>r.fulfill({contentType:"text/html",body:"<!doctype html><title>OCR test</title>"}));await p.goto(url+"ocr-test.html");
 const headers=["Date","Description","Debit","Credit","Balance","Reference"],xs=[35,145,330,425,520,625];
 const makeImage=async(rows)=>p.evaluate(({rows,xs})=>{const c=document.createElementNS("http://www.w3.org/1999/xhtml","canvas");c.width=2400;c.height=1080;const ctx=c.getContext("2d");ctx.scale(3,3);ctx.fillStyle="#fff";ctx.fillRect(0,0,800,360);ctx.fillStyle="#111";ctx.font="bold 14px Arial";rows.forEach((r,i)=>{ctx.font=(i===0?"bold ":"")+"14px Arial";r.forEach((v,j)=>ctx.fillText(v,xs[j],65+i*42))});return c.toDataURL("image/png")},{rows,xs});
 const data1=["2026-11-01","Salary","0.00","5000.00","6000.00","REF101"];
 const data2=["2026-11-02","Groceries","250.00","0.00","5750.00","REF102"];
 const data3=["2026-11-03","Utilities","150.00","0.00","5600.00","REF103"];
 const doc=await PDFDocument.create();const page=doc.addPage([800,360]);page.drawImage(await doc.embedPng(await makeImage([headers,data1,data2])),{x:0,y:0,width:800,height:360});const scan=await doc.save();await writeFile(out+"/scanned.pdf",scan);
 const mixed=await PDFDocument.create();const [copied]=await mixed.copyPages(doc,[0]);mixed.addPage(copied);const next=mixed.addPage([800,360]),font=await mixed.embedFont(StandardFonts.Helvetica);[headers,data3].forEach((r,i)=>r.forEach((v,j)=>next.drawText(v,{x:xs[j],y:295-i*42,size:14,font,color:rgb(0,0,0)})));const mixedBytes=await mixed.save();await writeFile(out+"/mixed.pdf",mixedBytes);
 async function parse(bytes,options={}){
  return p.evaluate(async({bytes,options})=>{
   const {parsePdf}=await import("/src/parsers/pdf.ts");
   const {findHeader}=await import("/shared/mapping.ts");
   const {normalizeRow,balanceStatus}=await import("/shared/normalization.ts");
   const log=[],controller=new AbortController();
   try{
    const rows=await parsePdf(Uint8Array.from(bytes).buffer,m=>{log.push(m);if(options.cancel&&m.startsWith("Recognizing scanned"))controller.abort()},controller.signal);
    const h=findHeader(rows);if(!h)return {rows,log,error:"header not found"};
    const cfg={...h.mapping,accountId:"00000000-0000-4000-8000-000000000001",headerId:"00000000-0000-4000-8000-000000000002",mode:"split",dateOrder:"ISO",grouping:"none",signedConvention:"outflow-negative",order:"oldest-first",opening:"1000.00",closing:options.mixed?"5600.00":"5750.00"};
    const normalized=rows.map(r=>normalizeRow(r,h.row,cfg,"INR")),cand=normalized.filter(r=>r.disposition==="candidate"),bad=normalized.filter(r=>r.disposition==="invalid");let sum=0n,balance=100000n,mismatch=0;
    const minor=v=>BigInt(v.replace(".",""));for(const r of cand){sum+=minor(r.amount);balance+=minor(r.amount);if(balance!==minor(r.balance))mismatch++}
    const status=balanceStatus({invalid:bad.length,count:cand.length,sum,opening:100000n,closing:options.mixed?560000n:575000n,card:false,runningMismatch:mismatch,runningMissing:0,runningRequested:true});
    return {rows,normalized,status,mismatch,log};
   }catch(e){return {error:e.message,name:e.name,log}}
  },{bytes:[...bytes],options});
 }
 for(const [name,bytes,mixedFlag] of [["raster-only",scan,false],["mixed text and raster",mixedBytes,true]]){
  const r=await parse(bytes,{mixed:mixedFlag});await writeFile(out+"/"+(mixedFlag?"mixed":"scanned")+".json",JSON.stringify(r,null,2));
  console.log(name,JSON.stringify(r));
  assert.equal(r.error,undefined);assert.equal(r.status.status,"passed");assert.equal(r.mismatch,0);
  const candidates=r.normalized.filter(x=>x.disposition==="candidate");assert.deepEqual(candidates.map(x=>x.amount),mixedFlag?["5000.00","-250.00","-150.00"]:["5000.00","-250.00"]);assert.deepEqual(candidates.map(x=>x.reference),mixedFlag?["REF101","REF102","REF103"]:["REF101","REF102"]);
  assert.ok(r.rows.some(x=>x.issues.some(i=>i.startsWith("OCR source:"))));checks.push(name);
 }
 const cancel=await parse(scan,{cancel:true});assert.equal(cancel.name,"AbortError");checks.push("cancel");
 const blank=await PDFDocument.create();blank.addPage([800,360]);const b=await parse(await blank.save());assert.match(b.error,/no readable words/);checks.push("blank rejected");
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);checks.push("no third-party requests or page errors");
 console.log(JSON.stringify({checks,passed:checks.length,external,errors}));
}finally{await browser?.close();await server.close()}
