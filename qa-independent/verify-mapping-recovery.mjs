import assert from "node:assert/strict";
import {chromium} from "@playwright/test";
import {createServer} from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
const server=await createServer({configFile:false,plugins:[react(),tailwind()],cacheDir:"release/mapping-recovery/vite-cache",server:{host:"127.0.0.1",port:54501,strictPort:false,watch:null}});
const uuid=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0"),account=uuid(50),doc=uuid(60);
const document={id:doc,filename:"SmartSpend_SYNTHETIC_statement_fixed.pdf",mime:"application/pdf",byte_size:2920,sha256:"a".repeat(64),status:"needs_mapping",revision:3};
const headers=["Date","Description","Debit","Credit","Balance","Reference"];
const cells=[["Synthetic bank statement"],["SMARTSPEND DEMO"],["Not issued by a bank"],["Demo current account"],["Account DEMO-0001"],["Opening balance 10000.00"],["Closing balance 30320.50"],headers,["2026-11-01","Salary credit","0.00","45000.00","55000.00","DEMO001"],["2026-11-02","Rent payment","12000.00","0.00","43000.00","DEMO002"],["2026-11-03","UPI grocery store","1850.50","0.00","41149.50","DEMO003"]];
const rows=cells.map((c,i)=>({id:uuid(i+1),locator:{kind:"pdf",page:1,row:i+1,bbox:[20,500-i*20,590,515-i*20]},cells:c,positions:c.map((_,j)=>20+j*95),issues:[],disposition:"candidate"}));
let browser;let posts=[],checks=[],errors=[];let failure=true;
try{
 await server.listen();const url=server.resolvedUrls.local[0],origin=new URL(url).origin;browser=await chromium.launch({channel:"chrome",headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:"block"}),p=await context.newPage();
 p.on("pageerror",e=>errors.push(e.message));
 await context.route("**/*",async r=>{const req=r.request(),u=new URL(req.url());if(u.origin!==origin)return r.abort();if(!u.pathname.startsWith("/api/v1/"))return r.continue();
 const path=u.pathname.slice(7);
 if(req.method()!=="GET"){
  posts.push({path,data:req.postDataJSON()});
  if(path.endsWith("/mapping"))return r.fulfill(failure?{status:422,json:{code:"INVALID_MAPPING"}}:{status:201,json:{version:1,state:"normalizing"}});
  if(path.endsWith("/normalize"))return r.fulfill({status:409,json:{code:"NORMALIZATION_CONFLICT"}});
  return r.abort();
 }
 if(path==="/health/ready")return r.fulfill({json:{status:"ready",mode:"local"}});
 if(path==="/documents")return r.fulfill({json:{documents:[document],next:null}});
 if(path.endsWith("/preview"))return r.fulfill({json:{document,rows,next:null}});
 if(path==="/ledger/accounts")return r.fulfill({json:{accounts:[{id:account,name:"Demo account",institution:"Synthetic",type:"bank",currency:"INR",owner_confirmed:1,revision:1,archived:0}],next:null}});
 if(path.endsWith("/mapping"))return r.fulfill({json:{mapping:null}});
 if(path==="/ledger/transactions")return r.fulfill({json:{transactions:[],next:null}});
 return r.fulfill({status:404,json:{code:"NOT_AVAILABLE"}});
 });
 await p.goto(url+"#documents");await p.getByRole("button",{name:"Preview rows",exact:true}).click();const form=p.locator(".normalization-section");
 const header=form.getByLabel("Header row"),confirm=form.getByRole("button",{name:"Confirm and normalize"}),suggest=form.getByRole("button",{name:"Use suggested mapping"});
 await header.waitFor();await p.locator('tr[data-header-row="true"]').getByText("Suggested header",{exact:true}).waitFor();assert.equal(await header.inputValue(),uuid(8));checks.push("suggested row identified and highlighted");
 await form.getByLabel("Statement account").selectOption(account);assert.equal(await confirm.isEnabled(),true);
 await header.selectOption(uuid(4));assert.equal(await confirm.isDisabled(),true);await form.getByText(/looks like account information or metadata/).waitFor();assert.equal(await header.getAttribute("aria-invalid"),"true");
 await form.locator("form.mapping-form").evaluate(el=>el.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));assert.equal(posts.length,0);checks.push("metadata selection and forced invalid submit blocked");
 await suggest.click();assert.equal(await header.inputValue(),uuid(8));assert.equal(await form.getByLabel("Statement account").inputValue(),account);assert.equal(await form.getByLabel("Debit column").inputValue(),"2");assert.equal(await form.getByLabel("Credit column").inputValue(),"3");await form.getByText("INR 45000.00",{exact:true}).waitFor();checks.push("one-click recovery and valid preview");
 await form.getByLabel("Credit column").selectOption("2");assert.equal(await confirm.isDisabled(),true);await form.getByText("Credit must use a different column.").waitFor();await suggest.click();checks.push("duplicate columns blocked");
 await form.getByLabel("Opening balance (optional)").fill("10000.00");assert.equal(await confirm.isDisabled(),true);await form.getByText("Enter both opening and closing balances, or leave both empty.").waitFor();await form.getByLabel("Closing balance (optional)").fill("not money");assert.equal(await confirm.isDisabled(),true);await form.getByText(/Closing balance is not a valid INR amount/).waitFor();await form.getByLabel("Closing balance (optional)").fill("30320.50");assert.equal(await confirm.isEnabled(),true);checks.push("paired and numeric balances validated");
 await confirm.click();await form.getByRole("alert").filter({hasText:"The mapping is incomplete"}).waitFor();assert.equal(posts.length,1);await suggest.click();assert.equal(await form.getByRole("alert").count(),0);assert.equal(await form.getByLabel("Closing balance (optional)").inputValue(),"30320.50");checks.push("friendly server error and recovery preserves balances");
 failure=false;await confirm.click();await form.getByRole("alert").filter({hasText:"Normalization was interrupted"}).waitFor();assert.equal(posts.length,3);assert.equal(posts[1].data.config.headerId,uuid(8));assert.equal(posts[1].data.config.credit,3);assert.equal(posts[1].data.config.debit,2);assert.equal(posts[2].data.version,1);checks.push("valid mapping and normalization requests");
 await p.setViewportSize({width:390,height:844});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));checks.push("mobile layout");
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:checks.length,checks,errors,scope:"mocked API, actual browser UI and normalization preview"}));
}finally{await browser?.close();await server.close()}
