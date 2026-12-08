import assert from "node:assert/strict";
import {chromium} from "@playwright/test";
import {createServer} from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
const server=await createServer({configFile:false,plugins:[react(),tailwind()],cacheDir:"release/discard-dialog/vite-cache",server:{host:"127.0.0.1",port:54507,strictPort:false,watch:null}});
const doc={id:"00000000-0000-4000-8000-000000000060",filename:"Synthetic statement.pdf",mime:"application/pdf",byte_size:2920,sha256:"a".repeat(64),status:"preview_ready",revision:5};
const protectedDoc={...doc,id:"00000000-0000-4000-8000-000000000061",filename:"Approved statement.pdf",status:"committed"};
let browser,deleted=false,fail=true,release;const requests=[],checks=[],errors=[];
try{
 await server.listen();const url=server.resolvedUrls.local[0],origin=new URL(url).origin;browser=await chromium.launch({channel:"chrome",headless:true});
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block"}),p=await context.newPage();p.on("pageerror",e=>errors.push(e.message));
 await context.route("**/*",async r=>{const req=r.request(),u=new URL(req.url());if(u.origin!==origin)return r.abort();if(!u.pathname.startsWith("/api/v1/"))return r.continue();const path=u.pathname.slice(7);
 if(req.method()==="DELETE"){requests.push({path,body:req.postDataJSON()});await new Promise(resolve=>release=resolve);if(fail)return r.fulfill({status:409,json:{code:"DISCARD_PROTECTED_OR_STALE"}});deleted=true;return r.fulfill({json:{id:doc.id,discarded:true}})}
 if(req.method()!=="GET")return r.abort();
 if(path==="/health/ready")return r.fulfill({json:{status:"ready",mode:"local"}});
 if(path==="/documents")return r.fulfill({json:{documents:deleted?[protectedDoc]:[doc,protectedDoc],next:null}});
 if(path==="/ledger/transactions")return r.fulfill({json:{transactions:[],next:null}});
 return r.fulfill({status:404,json:{code:"NOT_AVAILABLE"}});
 });
 await p.goto(url+"#documents");const trigger=p.getByRole("button",{name:"Discard",exact:true}),dialog=p.getByRole("dialog",{name:"Discard this statement?"});
 await trigger.waitFor();assert.equal(await trigger.count(),1);checks.push("protected documents have no discard action");
 await trigger.click();await dialog.waitFor();assert.equal(await dialog.getByText(doc.filename,{exact:true}).count(),1);assert.equal(await dialog.getByRole("button",{name:"Cancel"}).evaluate(el=>el===document.activeElement),true);assert.equal(requests.length,0);checks.push("modal displays correct filename and focuses safe action");
 await dialog.getByRole("button",{name:"Cancel"}).click();await dialog.waitFor({state:"hidden"});assert.equal(requests.length,0);assert.equal(await trigger.evaluate(el=>el===document.activeElement),true);await trigger.click();await p.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});assert.equal(requests.length,0);checks.push("cancel and Escape make no deletion request");
 await trigger.click();assert.ok(await dialog.evaluate(el=>el.getBoundingClientRect().width<=innerWidth));await dialog.getByRole("button",{name:"Discard statement"}).click();await dialog.getByText("Discarding statement…",{exact:true}).waitFor();assert.equal(await dialog.getByRole("button",{name:"Cancel"}).isDisabled(),true);await p.keyboard.press("Escape");assert.ok(await dialog.isVisible());assert.equal(requests.length,1);release();await dialog.getByRole("alert").waitFor();assert.ok(await dialog.getByRole("button",{name:"Discard statement"}).isDisabled());checks.push("busy state locks repeated confirmation and protected failure stays visible");
 await dialog.getByRole("button",{name:"Close"}).click();await trigger.waitFor();fail=false;await trigger.click();await dialog.getByRole("button",{name:"Discard statement"}).click();await dialog.getByText("Discarding statement…",{exact:true}).waitFor();release();await dialog.waitFor({state:"hidden"});await p.getByText("Discarded "+doc.filename+".",{exact:true}).waitFor();assert.equal(await p.getByText(doc.filename,{exact:true}).count(),0);assert.deepEqual(requests,[{path:"/documents/"+doc.id,body:{revision:5}},{path:"/documents/"+doc.id,body:{revision:5}}]);checks.push("explicit confirmation deletes only selected document and reports success");
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:checks.length,checks,errors}));
}finally{release?.();await browser?.close();await server.close()}
