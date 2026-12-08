// Real UI with controlled API responses; no hosted financial writes.
import assert from "node:assert/strict";
import {chromium} from "@playwright/test";
import {createServer} from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
const server=await createServer({configFile:false,plugins:[react(),tailwind()],cacheDir:"release/bulk-review/vite-cache",server:{host:"127.0.0.1",port:54505,strictPort:false,watch:null}});
const uuid=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0"),account=uuid(50),id=uuid(60);
const document={id,filename:"Synthetic statement.pdf",mime:"application/pdf",byte_size:2920,sha256:"a".repeat(64),status:"preview_ready",revision:5};
const cells=[["Opening balance","Total debit","Total credit","Closing balance"],["10000.00","12000.00","45000.00","43000.00"],["Date","Description","Debit","Credit","Balance","Reference"],["2026-11-01","Salary credit","0.00","45000.00","55000.00","DEMO001"],["2026-11-02","Rent payment","12000.00","0.00","43000.00","DEMO002"],["2026-11-03","Own savings transfer","0.00","0.00","43000.00","DEMO003"]];
const rows=cells.map((c,i)=>({id:uuid(i+1),locator:{kind:"pdf",page:1,row:i+1,bbox:[20,500-i*20,590,515-i*20]},cells:c,positions:c.map((_,j)=>20+j*95),issues:[]}));
let config={accountId:account,headerId:uuid(3),date:0,description:1,mode:"split",debit:2,credit:3,balance:4,reference:5,dateOrder:"ISO",grouping:"none",signedConvention:"outflow-negative",order:"newest-first"};
let version=1,passed=false,approved=new Set(),posts=[],browser,errors=[],checks=[];
const balance=()=>({status:passed?"passed":"mismatch",reason:passed?"Available statement balance checks passed":"Statement balance does not reconcile",total:6,invalid:0,candidates:3,net:"33000.00",currency:"INR",runningMismatch:passed?0:2,opening:config.opening??null,closing:config.closing??null,calculatedClosing:passed?"43000.00":null,diagnosticCount:passed?0:2,diagnostics:passed?[]:[{locator:rows[3].locator,actual:"55000.00",expected:"88000.00",reason:"Running balance"},{locator:rows[4].locator,actual:"43000.00",expected:"31000.00",reason:"Running balance"}]});
const normalized=()=>({version,state:"ready",currency:"INR",balance:balance(),next:null,rows:rows.map((r,i)=>({rawId:r.id,disposition:i<3?"metadata":"candidate",date:i<3?null:r.cells[0],description:i<3?null:r.cells[1],amount:i<3?null:["45000.00","-12000.00","0.00"][i-3],balance:i<3?null:r.cells[4],reason:i<3?"Header or preamble":null,source:{cells:r.cells},transactionId:approved.has(r.id)?uuid(100+i):null,approvedType:approved.has(r.id)?"income":null}))});
try{
 await server.listen();const url=server.resolvedUrls.local[0],origin=new URL(url).origin;browser=await chromium.launch({channel:"chrome",headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:"block"}),p=await context.newPage();p.on("pageerror",e=>errors.push(e.message));
 await context.route("**/*",async r=>{const req=r.request(),u=new URL(req.url());if(u.origin!==origin)return r.abort();if(!u.pathname.startsWith("/api/v1/"))return r.continue();const path=u.pathname.slice(7);
 if(req.method()!=="GET"){const data=req.postDataJSON();posts.push({path,data});
 if(path.endsWith("/mapping")){config=data.config;version++;document.revision++;return r.fulfill({status:201,json:{version,state:"normalizing"}})}
 if(path.endsWith("/normalize")){passed=true;return r.fulfill({json:{done:true,balance:balance()}})}
 if(path.endsWith("/approve")){if(data.rawId===uuid(5))return r.fulfill({status:409,json:{code:"APPROVAL_BLOCKED",message:"Possible overlapping transaction; review required."}});approved.add(data.rawId);document.revision++;return r.fulfill({status:201,json:{transactionId:uuid(100)}})}return r.abort()}
 if(path==="/health/ready")return r.fulfill({json:{status:"ready",mode:"local"}});
 if(path==="/documents")return r.fulfill({json:{documents:[document],next:null}});
 if(path.endsWith("/preview"))return r.fulfill({json:{document,rows,next:null}});
 if(path==="/ledger/accounts")return r.fulfill({json:{accounts:[{id:account,name:"Demo account",institution:"Synthetic",type:"bank",currency:"INR",owner_confirmed:1,revision:1,archived:0}],next:null}});
 if(path.endsWith("/mapping"))return r.fulfill({json:{mapping:{version,state:"ready",config,balance:balance()}}});
 if(path.endsWith("/normalized"))return r.fulfill({json:normalized()});
 if(path==="/ledger/transactions")return r.fulfill({json:{transactions:[],next:null}});
 return r.fulfill({status:404,json:{code:"NOT_AVAILABLE"}});
 });
 await p.goto(url+"#documents");await p.getByRole("button",{name:"Preview rows",exact:true}).click();const form=p.locator(".normalization-section");
 await form.getByText("Approval paused — fix the mapping first").waitFor();assert.equal(await form.getByRole("button",{name:"Approve row",exact:true}).count(),0);assert.equal(await form.getByRole("button",{name:"Open bulk review"}).count(),0);assert.equal(await form.getByText("88000.00",{exact:true}).count(),1);await form.getByRole("heading",{name:"Saved mapping settings"}).waitFor();checks.push("blocked mapping explains source discrepancies and saved configuration");
 await form.getByRole("button",{name:"Review and correct mapping"}).click();await form.getByRole("button",{name:"Use suggested balances and order"}).click();assert.equal(await form.getByLabel("Source order").inputValue(),"oldest-first");assert.equal(await form.getByLabel("Opening balance (optional)").inputValue(),"10000.00");assert.equal(await form.getByLabel("Closing balance (optional)").inputValue(),"43000.00");await form.getByRole("button",{name:"Confirm and normalize"}).click();await form.getByRole("heading",{name:"Statement balance: passed"}).waitFor();checks.push("one-click balances and order recovery");
 await form.getByRole("button",{name:"Open bulk review"}).click();const bulk=form.getByLabel("Bulk statement review",{exact:true});await bulk.getByLabel("Select Salary credit",{exact:true}).waitFor();assert.equal(await bulk.getByLabel("Type for Salary credit").inputValue(),"income");assert.equal(await bulk.getByLabel("Type for Rent payment").inputValue(),"purchase");assert.equal(await bulk.getByLabel("Type for Own savings transfer").inputValue(),"");assert.equal(await bulk.getByRole("button",{name:"Approve 0 reviewed rows"}).isDisabled(),true);checks.push("conservative type suggestions without auto selection");
 assert.equal(await form.getByText("Link a reversal",{exact:true}).count(),0);await form.getByLabel("Show advanced reversal controls for all rows").check();assert.equal(await form.getByText("Link a reversal",{exact:true}).count(),3);await form.getByLabel("Show advanced reversal controls for all rows").uncheck();checks.push("advanced reversal controls remain available");
 for(const name of ["Salary credit","Rent payment","Own savings transfer"])await bulk.getByLabel("Select "+name,{exact:true}).check();
 await bulk.getByLabel("Shared audit reason").fill("Verified against original synthetic statement");await bulk.getByLabel("I verified the selected rows, amounts and economic types against the original statement.").check();assert.equal(await bulk.getByRole("button",{name:"Approve 3 reviewed rows"}).isDisabled(),true);
 await bulk.getByLabel("Type for Own savings transfer").selectOption("internal_transfer");assert.equal(await bulk.getByRole("button",{name:"Approve 3 reviewed rows"}).isDisabled(),true);
 await bulk.getByLabel("I verified the selected rows, amounts and economic types against the original statement.").check();assert.equal(await bulk.getByRole("button",{name:"Approve 3 reviewed rows"}).isEnabled(),true);assert.equal(posts.filter(x=>x.path.endsWith("/approve")).length,0);checks.push("explicit per-row selection, type and final confirmation");
 await bulk.getByRole("button",{name:"Approve 3 reviewed rows"}).click();await p.locator(".workbench-section").getByText(/1 of 3 selected rows acknowledged. Stopped at Rent payment/).waitFor();assert.deepEqual(posts.filter(x=>x.path.endsWith("/approve")).map(x=>x.data.rawId),[uuid(4),uuid(5)]);assert.equal(approved.size,1);checks.push("partial failure stops later requests and retains outcome after remount");
 await p.setViewportSize({width:390,height:844});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));checks.push("mobile layout");assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:checks.length,checks,errors}));
}finally{await browser?.close();await server.close()}
