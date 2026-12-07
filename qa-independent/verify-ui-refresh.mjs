// Isolated browser-only visual/interaction verification. No remote calls or writes.
import assert from "node:assert/strict";
import {chromium} from "@playwright/test";
import {createServer} from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import {mkdir,writeFile} from "node:fs/promises";
const out="release/ui-refresh";await mkdir(out,{recursive:true});
const server=await createServer({configFile:false,cacheDir:"release/ui-refresh/vite-cache",plugins:[react(),tailwind()],optimizeDeps:{include:["react","react-dom/client","zod","papaparse","xlsx","pdfjs-dist","@supabase/auth-js"]},server:{host:"127.0.0.1",port:54481,strictPort:false,watch:null}});
let browser;const checks=[],errors=[],unexpected=[];let writes=0;
const metric={count:1,gross:"240.00",refunds:"0.00",reversals:"0.00",netExpense:"240.00",income:"0.00",merchantIncome:"0.00",merchantFees:"0.00",cashOutflow:"0.00",surplus:"-240.00"};
const acct="00000000-0000-4000-8000-000000000001";
const opts={accounts:[{id:acct,name:"Sample checking account",masked_identifier:"0123",currency:"INR",type:"bank"}],categories:[{id:"shopping",name:"Shopping",archived:0}],payments:["card"],currencies:["INR","USD"]};
const row={...metric,id:"sample-1",transaction_date:"2026-11-03",description:"Sample purchase",merchants:"Sample merchant",categories:"Shopping",account_id:acct,account_name:"Sample checking account",masked_identifier:"0123",currency:"INR",amount:"-240.00",type:"purchase",payment_method:"card",source_count:1,sources:[]};
const payloads={"/analytics/options":opts,"/analytics/summary":{version:1,currency:"INR",summary:{...metric,first_date:"2026-11-03",last_date:"2026-11-03",neutral_legs:0},months:[{...metric,label:"2026-11"}],breakdown:[{...metric,key:"shopping",label:"Shopping"}],monthsTruncated:false,breakdownTruncated:false,review:{pending:0,pendingValue:"0.00",invalid:0,unprocessedDocuments:0,scope:"All dates and accounts"}},"/analytics/transactions":{version:1,rows:[row],next:null},"/documents":{documents:[{id:"sample-doc",filename:"Sample statement.csv",byte_size:2048,mime:"text/csv",sha256:"a".repeat(64),status:"preview_ready",revision:1}],next:null},"/ledger/accounts":opts,"/ledger/transactions":{transactions:[],next:null},"/review/queue":{rows:[],next:null},"/reconciliation/anchors":{transactions:[],next:null},"/reconciliation/history":{links:[],overlaps:[],truncated:false},"/reconciliation/totals":{currencies:[]},"/reconciliation/extended-history":{reversals:[],gatewayBatches:[],truncated:false},"/reconciliation/gateway-payouts":{payouts:[]},"/classification/settings":{version:1,categories:opts.categories,rules:[]},"/classification/preview":{version:1,rows:[],next:null}};
async function check(name,fn){try{await fn();checks.push({name,pass:true})}catch(e){checks.push({name,pass:false,error:e.message.slice(0,350)})}}
async function pageFor(auth,theme){const p=await browser.newPage({viewport:{width:1440,height:900},colorScheme:theme,serviceWorkers:"block",reducedMotion:"reduce",acceptDownloads:true});p.setDefaultTimeout(12000);p.on("pageerror",e=>errors.push(e.message));await p.route("**/*",async r=>{const req=r.request(),u=new URL(req.url());if(u.origin!==new URL(server.resolvedUrls.local[0]).origin)return r.abort();if(!u.pathname.startsWith("/api/v1/"))return r.continue();if(req.method()!=="GET"){writes++;return r.abort()}const path=u.pathname.slice(7);if(path==="/health/ready")return r.fulfill({status:auth?401:200,json:auth?{mode:"supabase",auth:{url:"https://abcdefghijklmnopqrst.supabase.co",key:"sb_publishable_fixture_fixture_fixture"}}:{status:"ready",mode:"local"}});if(path in payloads)return r.fulfill({json:payloads[path]});if(path.includes("usage"))return r.fulfill({status:404,json:{code:"NOT_AVAILABLE"}});unexpected.push(path);return r.fulfill({status:404,json:{code:"MOCK_NOT_FOUND"}})});return p}
async function layout(p,width){await p.setViewportSize({width,height:900});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),"horizontal overflow at "+width)}
try{
 await server.listen();console.log("UI listener "+server.resolvedUrls.local[0]);browser=await chromium.launch({channel:"chrome",headless:true,args:["--disable-background-networking"]});
 const url=server.resolvedUrls.local[0];
 for(const theme of ["light","dark"]){
  const p=await pageFor(true,theme);
  await p.goto(url,{waitUntil:"domcontentloaded"});await p.getByRole("heading",{name:"Welcome back"}).waitFor();
  await check("auth desktop "+theme,async()=>{assert.equal(await p.locator(".auth-art svg").count(),1);assert.ok((await p.locator(".auth-art").boundingBox()).width>400);await p.screenshot({path:out+"/login-desktop-"+theme+".png",fullPage:true});});
  for(const width of [320,390,768,1024,1440])await check("login "+theme+" "+width,()=>layout(p,width));
  for(const [width,height] of [[1920,1080],[1649,814],[1366,650],[1280,630],[1024,576],[800,600]]){
   await check("login viewport fit "+theme+" "+width+"x"+height,async()=>{
    await p.setViewportSize({width,height});
    const bounds=await p.evaluate(()=>({scroll:document.documentElement.scrollHeight,height:innerHeight,width:document.documentElement.scrollWidth,viewport:innerWidth,footer:document.querySelector(".auth-footnote").getBoundingClientRect().bottom,caption:document.querySelector(".auth-art-caption").getBoundingClientRect().bottom,art:document.querySelector(".auth-art").getBoundingClientRect().bottom}));
    assert.ok(bounds.scroll<=height+1&&bounds.width<=width+1&&bounds.footer<=height+1&&bounds.caption<=height+1,JSON.stringify(bounds));
    if(width===1280)await p.screenshot({path:out+"/login-1280x630-"+theme+".png"});
   });
  }
  await check("short signup remains scrollable "+theme,async()=>{
   await p.setViewportSize({width:1024,height:500});
   await p.getByRole("button",{name:"Create account",exact:true}).click();await p.getByRole("heading",{name:"Create your account"}).waitFor();
   await p.getByRole("button",{name:"Create account",exact:true}).scrollIntoViewIfNeeded();
   const submit=await p.getByRole("button",{name:"Create account",exact:true}).boundingBox();assert.ok(submit&&submit.y>=0&&submit.y+submit.height<=501,"signup submit must be reachable");
   await p.getByRole("button",{name:"Back to sign in"}).click();
  });
  await check("auth form interactions "+theme,async()=>{await p.getByRole("button",{name:"Sign in",exact:true}).click();await p.getByText("Enter your email address.",{exact:true}).waitFor();await p.getByLabel("Email address").fill("fixture@example.test");await p.locator("#auth-password").fill("Test-password-123");await p.getByRole("button",{name:"Show password",exact:true}).click();assert.equal(await p.locator("#auth-password").getAttribute("type"),"text");await p.getByRole("button",{name:"Hide password",exact:true}).click();await p.getByRole("button",{name:"Create account",exact:true}).click();await p.getByRole("heading",{name:"Create your account"}).waitFor();await layout(p,320);await p.screenshot({path:out+"/signup-mobile-"+theme+".png",fullPage:true});await p.getByRole("button",{name:"Back to sign in"}).click();await p.getByRole("button",{name:"Forgot password?"}).click();await p.getByRole("heading",{name:"Reset your password"}).waitFor();assert.equal(await p.locator("#auth-password").count(),0);await p.getByRole("button",{name:"Back to sign in"}).click();await layout(p,390);await p.screenshot({path:out+"/login-mobile-"+theme+".png",fullPage:true})});
  await p.close();
  const q=await pageFor(false,theme);await q.goto(url+"#overview",{waitUntil:"domcontentloaded"});await q.getByRole("button",{name:"Export CSV"}).waitFor();
  for(const [id,title] of [["overview","Overview"],["transactions","Transactions"],["analytics","Analytics"],["accounts","Accounts"],["documents","Documents"],["review","Review"],["reconciliation","Reconciliation"],["rules","Rules & categories"],["settings","Settings"]]){
   await check("screen "+theme+" "+id,async()=>{await q.setViewportSize({width:1440,height:900});await q.locator('nav a[href="#'+id+'"]').click();await q.getByRole("heading",{name:title,level:1,exact:true}).waitFor();await q.waitForTimeout(180);for(const width of [320,390,768,1440])await layout(q,width);if(["overview","analytics","documents"].includes(id)){await q.screenshot({path:out+"/"+id+"-desktop-"+theme+".png",fullPage:true});await layout(q,390);await q.screenshot({path:out+"/"+id+"-mobile-"+theme+".png",fullPage:true})}})
  }
  await check("mobile navigation "+theme,async()=>{await layout(q,390);await q.getByRole("button",{name:"Toggle navigation"}).click();await q.getByRole("link",{name:"Transactions",exact:true}).click();await q.getByRole("region",{name:"Transaction tracker"}).waitFor();assert.equal(await q.getByRole("button",{name:"Toggle navigation"}).getAttribute("aria-expanded"),"false")});
  await q.close()
 }
}finally{await browser?.close();await server.close()}
const report={passed:checks.filter(x=>x.pass).length,total:checks.length,checks,errors,unexpected,writes,scope:"Actual current source rendered in isolated Chrome; mocked read-only APIs and auth bootstrap, no actual provider login, no remote calls, no financial writes."};
await writeFile(out+"/verification.json",JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(report.passed!==report.total||errors.length||writes)process.exitCode=1;
