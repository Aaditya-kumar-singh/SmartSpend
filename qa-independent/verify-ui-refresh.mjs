// Isolated browser-only visual/interaction verification. No remote calls or writes.
import assert from "node:assert/strict";
import {chromium} from "@playwright/test";
import {createServer} from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import {mkdir,writeFile} from "node:fs/promises";
import {PDFDocument, rgb} from "pdf-lib";
import {createHash} from "node:crypto";
const out="release/ui-refresh";await mkdir(out,{recursive:true});
const server=await createServer({configFile:false,cacheDir:"release/ui-refresh/vite-cache",plugins:[react(),tailwind()],optimizeDeps:{include:["react","react-dom/client","zod","papaparse","xlsx","pdfjs-dist","@supabase/auth-js"]},server:{host:"127.0.0.1",port:54481,strictPort:false,watch:null}});
let browser;const checks=[],errors=[],unexpected=[];let writes=0;
const metric={count:1,gross:"240.00",refunds:"0.00",reversals:"0.00",netExpense:"240.00",income:"0.00",merchantIncome:"0.00",merchantFees:"0.00",cashOutflow:"0.00",surplus:"-240.00"};
const acct="00000000-0000-4000-8000-000000000001";
const opts={accounts:[{id:acct,name:"Sample checking account",masked_identifier:"0123",currency:"INR",type:"bank"}],categories:[{id:"shopping",name:"Shopping",archived:0}],payments:["card"],currencies:["INR","USD"]};
const row={...metric,id:"sample-1",transaction_date:"2026-11-03",description:"Sample purchase",merchants:"Sample merchant",categories:"Shopping",account_id:acct,account_name:"Sample checking account",masked_identifier:"0123",currency:"INR",amount:"-240.00",type:"purchase",payment_method:"card",source_count:1,sources:[]};
const payloads={"/analytics/options":opts,"/analytics/summary":{version:1,currency:"INR",summary:{...metric,first_date:"2026-11-03",last_date:"2026-11-03",neutral_legs:0},months:[{...metric,label:"2026-11"}],breakdown:[{...metric,key:"shopping",label:"Shopping"}],monthsTruncated:false,breakdownTruncated:false,review:{pending:0,pendingValue:"0.00",invalid:0,unprocessedDocuments:0,scope:"All dates and accounts"}},"/analytics/transactions":{version:1,rows:[row],next:null},"/documents":{documents:[{id:"sample-doc",filename:"Sample statement.csv",byte_size:2048,mime:"text/csv",sha256:"a".repeat(64),status:"preview_ready",revision:1}],next:null},"/ledger/accounts":opts,"/ledger/transactions":{transactions:[],next:null},"/review/queue":{rows:[],next:null},"/reconciliation/anchors":{transactions:[],next:null},"/reconciliation/history":{links:[],overlaps:[],truncated:false},"/reconciliation/totals":{currencies:[]},"/reconciliation/extended-history":{reversals:[],gatewayBatches:[],truncated:false},"/reconciliation/gateway-payouts":{payouts:[]},"/classification/settings":{version:1,categories:opts.categories,rules:[]},"/classification/preview":{version:1,rows:[],next:null}};
async function check(name,fn){try{await fn();checks.push({name,pass:true})}catch(e){checks.push({name,pass:false,error:e.message.slice(0,350)})}}
async function pageFor(auth,theme){const context=await browser.newContext({viewport:{width:1440,height:900},colorScheme:theme,serviceWorkers:"block",reducedMotion:"reduce",acceptDownloads:true});const p=await context.newPage();p.setDefaultTimeout(12000);context.on("page",tab=>tab.on("pageerror",e=>errors.push(e.message)));p.on("pageerror",e=>errors.push(e.message));await context.route("**/*",async r=>{const req=r.request(),u=new URL(req.url());if(u.origin!==new URL(server.resolvedUrls.local[0]).origin)return r.abort();if(!u.pathname.startsWith("/api/v1/"))return r.continue();if(req.method()!=="GET"){writes++;return r.abort()}const path=u.pathname.slice(7);if(path==="/health/ready")return r.fulfill({status:auth?401:200,json:auth?{mode:"supabase",auth:{url:"https://abcdefghijklmnopqrst.supabase.co",key:"sb_publishable_fixture_fixture_fixture"}}:{status:"ready",mode:"local"}});if(path==="/analytics/summary"&&u.searchParams.get("currency")!=="INR"){const zero=Object.fromEntries(Object.keys(metric).map(k=>[k,k==="count"?0:"0.00"]));return r.fulfill({json:{...payloads[path],currency:u.searchParams.get("currency"),summary:{...zero,neutral_legs:0,first_date:null,last_date:null},months:[],breakdown:[]}})}if(path==="/analytics/transactions"&&u.searchParams.get("currency")!=="INR")return r.fulfill({json:{version:1,rows:[],next:null}});if(path in payloads)return r.fulfill({json:payloads[path]});if(path.includes("usage"))return r.fulfill({status:404,json:{code:"NOT_AVAILABLE"}});unexpected.push(path);return r.fulfill({status:404,json:{code:"MOCK_NOT_FOUND"}})});return p}
async function layout(p,width){await p.setViewportSize({width,height:900});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),"horizontal overflow at "+width)}
try{
 await server.listen();console.log("UI listener "+server.resolvedUrls.local[0]);browser=await chromium.launch({channel:"chrome",headless:true,args:["--disable-background-networking"]});
 const url=server.resolvedUrls.local[0];
 for(const theme of ["light","dark"]){
  const p=await pageFor(true,theme);
  await p.goto(url,{waitUntil:"domcontentloaded"});await p.getByRole("heading",{name:"Welcome back"}).waitFor();
  await check("auth desktop "+theme,async()=>{assert.equal(await p.locator(".auth-art .auth-illustration").count(),1);assert.ok((await p.locator(".auth-art").boundingBox()).width>400);await p.screenshot({path:out+"/login-desktop-"+theme+".png",fullPage:true});});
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
  for(const [id,title] of [["overview","Overview"],["transactions","Transactions"],["analytics","Analytics"],["accounts","Accounts"],["documents","Documents"],["review","Review"],["reconciliation","Reconciliation"],["rules","Rules & categories"],["settings","Settings"],["profile","Profile"]]){
   await check("screen "+theme+" "+id,async()=>{await q.setViewportSize({width:1440,height:900});await q.locator('#workspace-navigation nav a[href="#'+id+'"]').click();await q.getByRole("heading",{name:title,level:1,exact:true}).waitFor();await q.waitForTimeout(180);for(const width of [320,390,768,1440])await layout(q,width);if(["overview","analytics","documents"].includes(id)){await q.screenshot({path:out+"/"+id+"-desktop-"+theme+".png",fullPage:true});await layout(q,390);await q.screenshot({path:out+"/"+id+"-mobile-"+theme+".png",fullPage:true})}})
  }
  await check("mobile navigation "+theme,async()=>{await layout(q,390);await q.locator("#workspace-navigation").getByRole("link",{name:"Transactions",exact:true}).click();await q.getByRole("region",{name:"Transaction tracker"}).waitFor();assert.equal(await q.locator(".dock-link[aria-current=page]").getAttribute("href"),"#transactions")});
  await q.close()
 }
 const q=await pageFor(false,"light");await q.goto(url+"#settings");await q.getByRole("heading",{name:"Appearance",exact:true}).waitFor();
 const key="smartspend.preferences.v1",attr=name=>q.locator("html").getAttribute("data-"+name);
 const themes=[["Forest","forest","#f4f6f3","#121a16"],["Ocean","ocean","#eef3f9","#101b2a"],["Graphite","graphite","#f2f3f5","#111317"],["Sandstone","sand","#f7f2e9","#211a15"],["Iris","iris","#f4f1fa","#1b1628"]];
 for(const [label,id,light,dark] of themes)for(const mode of ["light","dark"]){
  await check("theme "+id+" "+mode,async()=>{
   await layout(q,1440);await q.getByRole("radio",{name:label,exact:true}).check();await q.getByRole("radio",{name:mode==="light"?"Light":"Dark",exact:true}).check();
   assert.equal(await attr("palette"),id);assert.equal(await attr("mode"),mode);
   const tokens=await q.evaluate(()=>{const s=getComputedStyle(document.documentElement);return Object.fromEntries(["bg","surface","fg","muted","accent","primary","on-primary","soft","danger"].map(k=>[k,s.getPropertyValue("--"+k).trim()]))});
   assert.equal(tokens.bg,mode==="light"?light:dark);
   const lum=c=>{const v=c.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return v[0]*.2126+v[1]*.7152+v[2]*.0722};
   for(const [a,b] of [["fg","surface"],["muted","surface"],["muted","bg"],["accent","soft"],["primary","on-primary"],["danger","surface"]]){const l=[lum(tokens[a]),lum(tokens[b])].sort((x,y)=>y-x);assert.ok((l[0]+.05)/(l[1]+.05)>=4.5,a+"/"+b)}
   await layout(q,320);await layout(q,1440);await q.screenshot({path:out+"/settings-"+id+"-"+mode+".png",fullPage:true});
   await q.locator('#workspace-navigation nav a[href="#overview"]').click();await q.getByRole("button",{name:"Export CSV"}).waitFor();await layout(q,390);await layout(q,1440);await q.screenshot({path:out+"/theme-"+id+"-"+mode+".png",fullPage:true});
   await q.locator('#workspace-navigation nav a[href="#settings"]').click();await q.getByRole("heading",{name:"Appearance",exact:true}).waitFor();
  });
 }
 await check("system preference and explicit override",async()=>{
  await q.getByRole("radio",{name:"System",exact:true}).check();await q.emulateMedia({colorScheme:"dark"});await q.waitForFunction(()=>document.documentElement.dataset.mode==="dark");await q.emulateMedia({colorScheme:"light"});await q.waitForFunction(()=>document.documentElement.dataset.mode==="light");await q.getByRole("radio",{name:"Dark",exact:true}).check();assert.equal(await attr("mode"),"dark");
 });
 await check("density navigation and motion controls",async()=>{
  const padding=()=>q.locator(".app-main").evaluate(el=>getComputedStyle(el).paddingTop);
  await q.getByRole("radio",{name:"Compact",exact:true}).check();assert.equal(await padding(),"20px");await q.getByRole("radio",{name:"Spacious",exact:true}).check();assert.equal(await padding(),"40px");
  await q.getByRole("radio",{name:"Icon rail",exact:true}).check();assert.equal(Math.round((await q.locator(".sidebar").boundingBox()).width),68);await q.getByRole("radio",{name:"macOS-style dock",exact:true}).check();assert.ok(await q.locator(".workspace-dock").isVisible());
  await q.getByRole("radio",{name:"Icon rail",exact:true}).check();await q.emulateMedia({reducedMotion:"no-preference"});await q.getByRole("radio",{name:"Reduce motion",exact:true}).check();assert.equal(await attr("motion"),"reduce");assert.equal(await q.getByRole("button",{name:"Reset preferences"}).evaluate(el=>getComputedStyle(el).transitionDuration),"0s");
 });
 await check("saved preferences report currency and start page",async()=>{
  await q.getByLabel(/Default reporting currency/).selectOption("USD");await q.getByLabel(/Start page/).selectOption("analytics");await q.reload();await q.getByRole("heading",{name:"Appearance",exact:true}).waitFor();assert.equal(await attr("palette"),"iris");assert.equal(await attr("mode"),"dark");assert.equal(await attr("navigation"),"rail");assert.equal(await attr("density"),"spacious");assert.equal(await q.getByLabel(/Default reporting currency/).inputValue(),"USD");
  await q.goto(url);await q.getByRole("heading",{name:"Analytics",exact:true,level:1}).waitFor();await q.getByRole("button",{name:"Export CSV"}).waitFor();assert.equal(await q.getByLabel("Currency",{exact:true}).inputValue(),"USD");await q.getByText(/Approved ledger · USD/).waitFor();await q.getByLabel("Currency",{exact:true}).selectOption("INR");await q.getByRole("button",{name:"Apply filters",exact:true}).click();await q.getByText(/Approved ledger · INR/).waitFor();await q.getByRole("button",{name:"Reset",exact:true}).click();await q.getByText(/Approved ledger · USD/).waitFor();
 });
 await q.goto(url+"#settings");await q.getByRole("heading",{name:"Appearance",exact:true}).waitFor();
 await check("preferences propagate across tabs",async()=>{
  const other=await q.context().newPage();await other.goto(url+"#settings");await other.getByRole("heading",{name:"Appearance",exact:true}).waitFor();await q.getByRole("radio",{name:"Ocean",exact:true}).check();await other.waitForFunction(()=>document.documentElement.dataset.palette==="ocean");assert.equal(await other.getByRole("radio",{name:"Ocean",exact:true}).isChecked(),true);await other.close();
 });
 await check("saved theme applies before sign-in",async()=>{
  const saved=await q.evaluate(k=>localStorage.getItem(k),key);const auth=await pageFor(true,"light");await auth.addInitScript(({k,s})=>localStorage.setItem(k,s),{k:key,s:saved});await auth.goto(url);await auth.getByRole("heading",{name:"Welcome back"}).waitFor();assert.equal(await auth.locator("html").getAttribute("data-palette"),"ocean");assert.equal(await auth.locator("html").getAttribute("data-mode"),"dark");assert.equal(await auth.locator(".auth-art").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(24, 54, 84)");await auth.setViewportSize({width:1280,height:630});assert.ok(await auth.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1));await auth.screenshot({path:out+"/login-ocean-dark.png"});await auth.close();
 });
 await check("reset preserves unrelated storage",async()=>{
  await q.evaluate(()=>localStorage.setItem("test-unrelated-storage","keep"));await q.getByRole("button",{name:"Reset preferences"}).click();assert.deepEqual(await q.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),{fontFamily:"default",fontSize:"standard",fontWeight:"standard",palette:"forest",mode:"system",density:"comfortable",navigation:"full",currency:"INR",landing:"overview",motion:"system"});assert.equal(await q.evaluate(()=>localStorage.getItem("test-unrelated-storage")),"keep");
 });
 await check("invalid preferences fall back safely",async()=>{
  await q.evaluate(k=>localStorage.setItem(k,'{"palette":"unknown","currency":"BAD","mode":123}'),key);await q.reload();await q.getByRole("heading",{name:"Appearance",exact:true}).waitFor();assert.equal(await attr("palette"),"forest");assert.equal(await q.getByLabel(/Default reporting currency/).inputValue(),"INR");
 });
 await check("global typography options, hierarchy, persistence and responsive routes",async()=>{
  const p=await pageFor(false,"dark");await p.goto(url+"#settings");await p.getByRole("heading",{name:"Typography",exact:true}).waitFor();
  const family=p.getByLabel(/Font family/),size=p.getByLabel(/Font size/),weight=p.getByLabel(/Font weight/),root=p.locator("html"),heading=p.locator(".page-heading h1");
  const original=await heading.evaluate(el=>({size:parseFloat(getComputedStyle(el).fontSize),weight:parseInt(getComputedStyle(el).fontWeight)}));
  for(const [value,expected] of [["system","system-ui"],["arial","Arial"],["verdana","Verdana"],["georgia","Georgia"],["mono","Consolas"],["default","Segoe UI"]]){await family.selectOption(value);assert.ok((await root.evaluate(el=>getComputedStyle(el).fontFamily)).includes(expected))}
  for(const [value,factor] of [["compact",.95],["standard",1],["large",1.15],["extra",1.25]]){await size.selectOption(value);assert.ok(Math.abs(await heading.evaluate(el=>parseFloat(getComputedStyle(el).fontSize))-original.size*factor)<.1)}
  for(const [value,offset] of [["light",-50],["standard",0],["medium",50],["bold",100]]){await weight.selectOption(value);assert.equal(await heading.evaluate(el=>parseInt(getComputedStyle(el).fontWeight)),original.weight+offset)}
  await family.selectOption("verdana");await size.selectOption("extra");await weight.selectOption("bold");await p.reload();await p.getByRole("heading",{name:"Typography",exact:true}).waitFor();assert.equal(await family.inputValue(),"verdana");assert.equal(await size.inputValue(),"extra");assert.equal(await weight.inputValue(),"bold");
  for(const [route,title] of [["settings","Settings"],["overview","Overview"],["transactions","Transactions"],["analytics","Analytics"],["accounts","Accounts"],["documents","Documents"],["review","Review"],["reconciliation","Reconciliation"],["rules","Rules & categories"],["profile","Profile"]]){await p.goto(url+"#"+route);await p.getByRole("heading",{name:title,exact:true,level:1}).waitFor();await layout(p,320);await layout(p,390);await layout(p,1440)}
  await p.goto(url+"#settings");await p.getByRole("heading",{name:"Typography",exact:true}).waitFor();await p.screenshot({path:out+"/typography-settings.png",fullPage:true});
  const saved=await p.evaluate(()=>localStorage.getItem("smartspend.preferences.v1"));const a=await pageFor(true,"dark");await a.addInitScript(s=>localStorage.setItem("smartspend.preferences.v1",s),saved);await a.goto(url);await a.getByRole("heading",{name:"Welcome back"}).waitFor();assert.ok((await a.locator(".auth-panel input").first().evaluate(el=>getComputedStyle(el).fontFamily)).includes("Verdana"));await layout(a,320);await layout(a,1440);await a.close();
  const other=await p.context().newPage();await other.goto(url+"#settings");await other.getByRole("heading",{name:"Typography",exact:true}).waitFor();await family.selectOption("georgia");await other.waitForFunction(()=>document.documentElement.dataset.fontFamily==="georgia");assert.equal(await other.getByLabel(/Font family/).inputValue(),"georgia");await other.close();
  await p.getByRole("button",{name:"Reset typography"}).click();assert.equal(await family.inputValue(),"default");assert.equal(await size.inputValue(),"standard");assert.equal(await weight.inputValue(),"standard");await p.close();
 });
 await check("real 3D pointer interaction and reduced-motion fallback",async()=>{
  const p=await pageFor(true,"light");await p.setViewportSize({width:1280,height:630});await p.emulateMedia({reducedMotion:"no-preference"});await p.goto(url);await p.getByRole("heading",{name:"Welcome back"}).waitFor();
  const scene=p.locator(".auth-art-scene"),depth=p.locator(".auth-depth");const b=await scene.boundingBox();
  assert.ok(b&&b.height>100);await p.mouse.move(b.x+b.width*.8,b.y+b.height*.25);await p.waitForFunction(()=>document.querySelector(".auth-art-scene").style.getPropertyValue("--ry")!=="");await p.waitForTimeout(400);
  assert.notEqual(await depth.evaluate(el=>getComputedStyle(el).transform),"matrix(1, 0, 0, 1, 0, 0)");assert.ok(await scene.evaluate(el=>parseFloat(el.style.getPropertyValue("--ry"))>0));
  const email=p.getByLabel("Email address"),e=await email.boundingBox();await p.mouse.move(e.x+e.width*.8,e.y+e.height*.5);
  await p.waitForFunction(()=>document.querySelector("#auth-email").dataset.pointerActive==="true");assert.notEqual(await scene.evaluate(el=>el.style.getPropertyValue("--ry")),"");assert.ok(await scene.evaluate(el=>parseFloat(el.style.getPropertyValue("--shift-x"))>0));
  await p.evaluate(()=>document.dispatchEvent(new PointerEvent("pointerout",{relatedTarget:null,pointerType:"mouse"})));await p.waitForFunction(()=>document.querySelector(".auth-art-scene").style.getPropertyValue("--ry")==="");
  await p.emulateMedia({reducedMotion:"reduce"});await p.mouse.move(b.x+b.width*.7,b.y+b.height*.3);assert.equal(await depth.evaluate(el=>getComputedStyle(el).transform),"none");
  assert.equal(await scene.evaluate(el=>el.style.getPropertyValue("--ry")),"");assert.ok(await p.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1));await p.screenshot({path:out+"/login-depth-1280x630.png"});await p.close();
 });
 await check("primary button hover and press feedback",async()=>{
  const p=await pageFor(true,"light");await p.emulateMedia({reducedMotion:"no-preference"});await p.goto(url);const button=p.getByRole("button",{name:"Sign in",exact:true});await button.hover();await p.waitForTimeout(260);assert.equal(await button.evaluate(el=>getComputedStyle(el,"::after").opacity),"1");const b=await button.boundingBox();await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await p.mouse.down();await p.waitForTimeout(180);assert.ok((await button.evaluate(el=>getComputedStyle(el).transform)).includes("0.985"));await p.mouse.move(10,10);await p.mouse.up();await p.close();
 });
 await check("upload drag and drop shares existing validation",async()=>{
  await q.goto(url+"#documents");await q.getByLabel("Choose statement files").waitFor();const zone=q.locator(".upload-panel");
  const transfer=await q.evaluateHandle(()=>{const dt=new DataTransfer();for(let i=0;i<11;i++)dt.items.add(new File(["a,b"],"sample-"+i+".csv",{type:"text/csv"}));return dt});
  await zone.dispatchEvent("dragenter",{dataTransfer:transfer});assert.equal(await zone.getAttribute("data-dragging"),"true");await zone.dispatchEvent("drop",{dataTransfer:transfer});await q.getByText("Select at most 10 files.",{exact:true}).waitFor();assert.equal(await zone.getAttribute("data-dragging"),"false");assert.equal(await q.getByLabel("Choose statement files").isEnabled(),true);await transfer.dispose();
 });
 await check("quick navigation keyboard and mobile",async()=>{
  await q.setViewportSize({width:1440,height:900});await q.keyboard.press("Control+k");const d=q.getByRole("dialog",{name:"Quick navigation"});await d.waitFor();await d.getByLabel("Find a page").fill("reconciliation");await d.getByLabel("Find a page").press("Enter");await q.getByRole("heading",{name:"Reconciliation",level:1}).waitFor();await d.waitFor({state:"hidden"});
  await layout(q,320);await q.getByRole("button",{name:"Quick navigation",exact:true}).click();await d.getByLabel("Find a page").fill("nothing-matches-this");await d.getByText("No matching pages.").waitFor();await q.keyboard.press("Escape");await d.waitFor({state:"hidden"});await q.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Quick navigation");
 });
 await check("chart selection and actual month filter request",async()=>{
  await q.setViewportSize({width:1440,height:900});await q.goto(url+"#overview");await q.getByRole("button",{name:"Inspect 2026-11",exact:true}).click();const details=q.getByRole("region",{name:"Selected chart details"});await details.getByText("INR 240.00",{exact:true}).waitFor();
  await q.screenshot({path:out+"/interactive-chart.png",fullPage:true});
  const requested=q.waitForRequest(r=>{const u=new URL(r.url());return u.pathname.endsWith("/analytics/summary")&&u.searchParams.get("from")==="2026-11-01"&&u.searchParams.get("to")==="2026-11-30"});
  await details.getByRole("button",{name:"Filter to this month"}).click();await requested;await q.getByRole("button",{name:"Export CSV"}).waitFor();
  assert.equal(await q.getByLabel("From",{exact:true}).inputValue(),"2026-11-01");assert.equal(await q.getByLabel("To",{exact:true}).inputValue(),"2026-11-30");
  await q.getByRole("button",{name:"Remove from filter"}).click();assert.equal(await q.getByLabel("From",{exact:true}).inputValue(),"");await q.getByRole("button",{name:"Remove to filter"}).click();
  await q.getByRole("button",{name:"Inspect Shopping",exact:true}).click();await q.getByRole("region",{name:"Selected chart details"}).getByText("Shopping",{exact:true}).waitFor();await q.getByRole("button",{name:"Clear selection"}).click();assert.equal(await q.getByRole("region",{name:"Selected chart details"}).count(),0);
 });
 await check("advanced filter toggle and explicit apply",async()=>{
  await q.getByRole("button",{name:"Hide advanced filters"}).click();assert.equal(await q.getByLabel("From",{exact:true}).isVisible(),false);await q.getByLabel("Search",{exact:true}).fill("sample");await q.getByText("Unapplied changes",{exact:true}).waitFor();
  const request=q.waitForRequest(r=>{const u=new URL(r.url());return u.pathname.endsWith("/analytics/summary")&&u.searchParams.get("q")==="sample"});await q.getByRole("button",{name:"Apply filters",exact:true}).click();await request;
  await q.getByRole("button",{name:"Remove q filter"}).click();assert.equal(await q.getByLabel("Search",{exact:true}).inputValue(),"");await q.getByRole("button",{name:"Show advanced filters"}).click();assert.equal(await q.getByLabel("From",{exact:true}).isVisible(),true);await layout(q,320);
 });
 await check("PDF jump and bounded visual zoom",async()=>{
  const pdf=await PDFDocument.create();for(let i=0;i<2;i++){const page=pdf.addPage([400,500]);page.drawRectangle({x:30,y:30,width:340,height:440,color:rgb(.2,.3,.4)})}
  const bytes=Buffer.from(await pdf.save()),hash=createHash("sha256").update(bytes).digest("hex"),doc={id:"pdf-fixture",filename:"Two page fixture.pdf",mime:"application/pdf",byte_size:bytes.length,sha256:hash,status:"preview_ready",revision:1};
  await q.route("**/api/v1/documents",r=>r.fulfill({json:{documents:[doc],next:null}}));await q.route("**/api/v1/documents/pdf-fixture/chunks",r=>r.fulfill({json:{document:doc,chunks:[{ordinal:0,size:bytes.length,sha256:hash}],chunkSize:131072}}));await q.route("**/api/v1/documents/pdf-fixture/chunks/0",r=>r.fulfill({body:bytes,contentType:"application/octet-stream"}));
  await q.setViewportSize({width:1100,height:800});await q.goto(url+"#documents");await q.getByRole("button",{name:"View PDF",exact:true}).click();await q.getByText("Page 1 of 2",{exact:true}).waitFor();
  await q.getByLabel("Go to page").fill("2");await q.getByRole("button",{name:"Go",exact:true}).click();await q.getByText("Page 2 of 2",{exact:true}).waitFor();
  await layout(q,390);const canvas=q.locator(".pdf-canvas-wrap canvas");await q.getByLabel("Zoom",{exact:true}).selectOption("200");assert.ok(await canvas.evaluate(c=>c.getBoundingClientRect().width>c.parentElement.clientWidth));await layout(q,390);await q.getByLabel("Zoom",{exact:true}).selectOption("0");assert.ok(await canvas.evaluate(c=>c.getBoundingClientRect().width<=c.parentElement.clientWidth+1));await q.getByRole("button",{name:"Close original preview"}).click();assert.equal(await q.locator(".original-preview").count(),0);
 });
 await check("workspace cursor lighting follows position and preserves controls",async()=>{
  const p=await pageFor(false,"dark");await p.emulateMedia({reducedMotion:"no-preference"});await p.goto(url+"#overview");await p.getByRole("button",{name:"Export CSV"}).waitFor();
  const metric=p.locator(".metric").first();await metric.scrollIntoViewIfNeeded();const b=await metric.boundingBox();
  await p.mouse.move(b.x+b.width*.2,b.y+b.height*.5);await p.waitForFunction(()=>document.querySelector(".metric").dataset.pointerActive==="true");const left=await metric.evaluate(el=>parseFloat(el.style.getPropertyValue("--cursor-x")));assert.ok(left<35);
  await p.mouse.move(b.x+b.width*.8,b.y+b.height*.5);await p.waitForFunction(()=>parseFloat(document.querySelector(".metric").style.getPropertyValue("--cursor-x"))>65);assert.ok((await metric.evaluate(el=>getComputedStyle(el).backgroundImage)).includes("radial-gradient"));
  const after=await metric.boundingBox();assert.equal(after.width,b.width);assert.equal(after.x,b.x);
  const chart=p.getByRole("button",{name:"Inspect 2026-11",exact:true});await chart.scrollIntoViewIfNeeded();await chart.hover();await p.waitForFunction(()=>document.querySelector('[aria-label="Inspect 2026-11"]').dataset.pointerActive==="true");assert.equal(await metric.getAttribute("data-pointer-active"),null);await chart.click();await p.getByRole("region",{name:"Selected chart details"}).waitFor();
  const nav=p.locator('#workspace-navigation nav a[href="#settings"]');await nav.hover();await p.waitForFunction(()=>parseFloat(document.querySelector('#workspace-navigation nav a[href="#settings"]').style.getPropertyValue("--dock-scale"))>1.4);await nav.click();await p.getByRole("heading",{name:"Appearance",exact:true}).waitFor();
  const theme=p.locator(".theme-option").first();await theme.hover();await p.waitForFunction(()=>document.querySelector(".theme-option").dataset.pointerActive==="true");
  await p.getByRole("radio",{name:"Reduce motion",exact:true}).check();await p.waitForFunction(()=>!document.querySelector("[data-pointer-active]"));await theme.hover();assert.equal(await theme.getAttribute("data-pointer-active"),null);
  await p.getByRole("radio",{name:"Follow system",exact:true}).check();await theme.hover();await p.waitForFunction(()=>document.querySelector(".theme-option").dataset.pointerActive==="true");
  await theme.dispatchEvent("pointermove",{pointerType:"touch",clientX:10,clientY:10});await p.waitForFunction(()=>!document.querySelector("[data-pointer-active]"));
  await p.close();
 });
 await q.close();
 // Populated, isolated workbench regression. Any POST below is fulfilled by a
 // page-local fixture, never forwarded to a real API or database.
 const w=await pageFor(false,"light");await w.setViewportSize({width:1440,height:900});
 const locator={kind:"pdf",page:7,row:12,bbox:[1,2,3,4]};
 const a={...row,id:"sample-1",description:"First record",sources:[{filename:"fixture.pdf",locator:JSON.stringify(locator),reason:"fixture link"}]};
 const b={...row,id:"sample-2",description:"Second record",amount:"-125.00",sources:[]};
 const records=[a,b];
 const drawer=w.getByRole("dialog");
 const line=(name)=>w.locator(".desktop-ledger-table tr").filter({hasText:name});
 const detail=(r,revision=1)=>({transaction:{id:r.id,transaction_date:r.transaction_date,description:r.description,effective_description:r.effective_description??null,amount:r.amount,currency:r.currency,type:r.type,payment_method:r.payment_method,revision},audit:[],auditNext:null});
 await check("explicit currency override reset and filter privacy",async()=>{
  await w.goto(url+"#overview");await w.getByRole("button",{name:"Export CSV"}).waitFor();
  await w.getByLabel("Currency",{exact:true}).selectOption("USD");await w.getByLabel("Search",{exact:true}).fill("private fixture term");await w.getByRole("button",{name:"Apply filters"}).click();await w.getByText(/Approved ledger · USD/).waitFor();
  await w.goto(url+"#transactions");assert.equal(await w.getByLabel("Search",{exact:true}).inputValue(),"private fixture term");assert.equal(await w.evaluate(()=>sessionStorage.getItem("smartspend.report-filter.v1")),null);
  await w.goto(url+"#settings");await w.getByRole("button",{name:"Reset preferences"}).click();await w.goto(url+"#overview");await w.getByText(/Approved ledger · INR/).waitFor();assert.equal(await w.getByLabel("Currency",{exact:true}).inputValue(),"INR");assert.equal(await w.getByLabel("Search",{exact:true}).inputValue(),"");
  await w.getByLabel("Search",{exact:true}).fill("transient");await w.getByRole("button",{name:"Apply filters"}).click();await w.reload();await w.getByRole("button",{name:"Export CSV"}).waitFor();assert.equal(await w.getByLabel("Search",{exact:true}).inputValue(),"");
 });
 await w.route("**/api/v1/analytics/summary?*",r=>r.fulfill({json:{...payloads["/analytics/summary"],summary:{...payloads["/analytics/summary"].summary,count:2}}}));
 await w.route("**/api/v1/analytics/transactions?*",r=>r.fulfill({json:{version:1,rows:records,next:null}}));
 await w.route("**/api/v1/reconciliation/transactions/sample-1/evidence",r=>r.fulfill({json:{sources:[{filename:"fixture.pdf",locator,raw:{cells:["Original narration","-240.00"]},linkReason:"fixture link"}],truncated:false}}));
 await w.goto(url+"#transactions");await w.getByRole("button",{name:"Export CSV"}).waitFor();
 await check("source locator and populated evidence drawer",async()=>{
  // Hold the full-source response to check the serialized inline locator first.
  let release;const waiting=new Promise(resolve=>{release=resolve});
  await w.route("**/api/v1/reconciliation/transactions/sample-1/evidence",async r=>{await waiting;await r.fulfill({json:{sources:[{filename:"fixture.pdf",locator,raw:{cells:["Original narration","-240.00"]},linkReason:"fixture link"}],truncated:false}})});
  await line("First record").getByRole("button",{name:"1 source",exact:true}).click();
  await drawer.getByText(/PDF · Page 7 · Row 12/).waitFor();release();await drawer.getByText("Original narration",{exact:true}).waitFor();
  await drawer.getByRole("button",{name:"Close",exact:true}).click();await drawer.waitFor({state:"hidden"});await w.unroute("**/api/v1/reconciliation/transactions/sample-1/evidence");
  await w.route("**/api/v1/reconciliation/transactions/sample-1/evidence",r=>r.fulfill({json:{sources:[{filename:"fixture.pdf",locator,raw:{cells:["Original narration"]},linkReason:"fixture link"}],truncated:false}}));
 });
 await check("drawer late response cannot change selected transaction",async()=>{
  let started=false,release;const waiting=new Promise(resolve=>{release=resolve});
  await w.route("**/api/v1/review/transactions/sample-*",async r=>{const first=r.request().url().endsWith("sample-1");if(first){started=true;await waiting}await r.fulfill({json:detail(first?a:b,first?3:9)}).catch(()=>{})});
  await line("First record").getByRole("button",{name:"Edit / audit"}).click();
  for(let i=0;i<40&&!started;i++)await w.waitForTimeout(25);
  assert.ok(started);await drawer.getByRole("button",{name:"Close",exact:true}).click();await drawer.waitFor({state:"hidden"});
  await line("Second record").getByRole("button",{name:"Edit / audit"}).click();await drawer.getByLabel("Correct description").waitFor();
  release();await w.waitForTimeout(250);assert.equal(await drawer.getByLabel("Correct description").inputValue(),"Second record");assert.equal(await drawer.locator("#drawer-title").innerText(),"Second record");
  await drawer.getByRole("button",{name:"Close",exact:true}).click();await drawer.waitFor({state:"hidden"});await w.unroute("**/api/v1/review/transactions/sample-*");
 });
 await check("correction rejection and success refresh correct record and audit",async()=>{
  let rev=9,reject=true,posts=0;
  await w.route("**/api/v1/review/transactions/sample-2",r=>r.fulfill({json:{...detail(b,rev),audit:rev===10?[{id:"audit-1",action:"correction",reason:"Fixture correction",before_json:'{"description":"Second record"}',after_json:'{"description":"Corrected record"}',created_at:"2026-12-07"}]:[]}}));
  await w.route("**/api/v1/review/transactions/sample-2/correct",async r=>{
   assert.equal(r.request().method(),"POST");const body=r.request().postDataJSON();assert.equal(body.revision,9);assert.equal(body.description,"Corrected record");assert.equal(body.reason,"Fixture correction");posts++;
   if(reject)return r.fulfill({status:409,json:{code:"CORRECTION_BLOCKED",message:"Fixture correction blocked"}});
   b.effective_description=body.description;rev=10;return r.fulfill({status:201,json:{id:body.id,replayed:false}});
  });
  await line("Second record").getByRole("button",{name:"Edit / audit"}).click();await drawer.getByLabel("Correct description").fill("Corrected record");await drawer.getByLabel("Decision reason").fill("Fixture correction");
  await drawer.getByRole("button",{name:"Save correction"}).click();await drawer.getByText("Fixture correction blocked",{exact:true}).waitFor();assert.equal(await drawer.locator("#drawer-title").innerText(),"Second record");reject=false;
  await drawer.getByRole("button",{name:"Save correction"}).click();await drawer.getByText("Correction saved with original evidence and audit history.",{exact:true}).waitFor();assert.equal(await drawer.locator("#drawer-title").innerText(),"Corrected record");assert.equal(posts,2);
  const edit=drawer.getByRole("tab",{name:"Correct record"});await edit.focus();await edit.press("ArrowRight");await drawer.getByRole("tabpanel",{name:"Audit log"}).getByText("Fixture correction",{exact:true}).waitFor();
  await w.keyboard.press("Escape");await drawer.waitFor({state:"hidden"});
 });
 await check("populated mobile transaction cards and drawer",async()=>{
  await layout(w,320);assert.equal(await w.locator(".desktop-ledger-table").isVisible(),false);await w.locator(".mobile-tx-card").filter({hasText:"First record"}).getByRole("button",{name:"1 source",exact:true}).click();await drawer.getByText("Original narration",{exact:true}).waitFor();assert.ok(await drawer.evaluate(el=>el.scrollWidth<=el.clientWidth+1));await drawer.getByRole("button",{name:"Close",exact:true}).click();await drawer.waitFor({state:"hidden"});await layout(w,768);assert.equal(await w.locator(".mobile-tx-list").isVisible(),true);await layout(w,769);assert.equal(await w.locator(".desktop-ledger-table").isVisible(),true);
 });
 await check("reconciliation candidate request cannot overwrite new selection",async()=>{
  await w.setViewportSize({width:1440,height:900});
  const anchor=(r)=>({...r,revision:1,remaining:"240.00",reference_number:null});
  await w.route("**/api/v1/reconciliation/anchors?*",r=>r.fulfill({json:{transactions:[anchor(a),anchor(b)],next:null}}));
  let started=false,release;const waiting=new Promise(resolve=>{release=resolve});
  await w.route("**/api/v1/reconciliation/candidates/sample-*",async r=>{const first=r.request().url().endsWith("sample-1");if(first){started=true;await waiting}await r.fulfill({json:{anchor:anchor(first?a:b),kind:"purchase_refund",matches:[],truncated:false}}).catch(()=>{})});
  await w.goto(url+"#reconciliation");const outgoing=w.getByLabel("Outgoing transaction",{exact:true});await outgoing.locator('option[value="sample-2"]').waitFor({state:"attached"});await outgoing.selectOption("sample-1");
  for(let i=0;i<40&&!started;i++)await w.waitForTimeout(25);
  assert.ok(started);await outgoing.selectOption("sample-2");await w.locator(".compare-grid").getByText("Second record",{exact:true}).waitFor();release();await w.waitForTimeout(250);assert.equal(await outgoing.inputValue(),"sample-2");assert.equal(await w.locator(".compare-grid").getByText("First record",{exact:true}).count(),0);
 });
 await check("direct account creation with validation, retry identity and list filters",async()=>{
  const p=await pageFor(false,"dark"),accounts=[];let posts=0,firstId="",reject=true,failGet=true;
  await p.route("**/api/v1/ledger/accounts",async r=>{
   if(r.request().method()==="GET"){if(failGet)return r.fulfill({status:503,json:{code:"TEMPORARY"}});return r.fulfill({json:{accounts}})}
   assert.equal(r.request().headers()["x-smartspend-request"],"1");const body=r.request().postDataJSON();posts++;
   assert.match(body.id,/^[a-f0-9-]{36}$/);assert.equal(body.name,"Fixture savings");assert.equal(body.institution,"Fixture Bank");assert.equal(body.type,"bank");assert.equal(body.currency,"INR");assert.equal(body.maskedIdentifier,"1234");assert.equal(body.ownerConfirmed,true);
   if(reject){firstId=body.id;reject=false;return r.fulfill({status:503,json:{code:"TEMPORARY"}})}assert.equal(body.id,firstId);
   const account={id:body.id,name:body.name,institution:body.institution,type:body.type,currency:body.currency,masked_identifier:body.maskedIdentifier,owner_confirmed:1};accounts.push(account);return r.fulfill({status:201,json:{account}})
  });
  await p.goto(url+"#accounts");await p.getByRole("button",{name:"Retry accounts"}).waitFor();failGet=false;await p.getByRole("button",{name:"Retry accounts"}).click();await p.getByRole("heading",{name:"No accounts yet"}).waitFor();
  const add=p.getByRole("button",{name:"+ Add account",exact:true});await add.click();const dialog=p.getByRole("dialog",{name:"Create an account"});await dialog.waitFor();await p.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});assert.equal(posts,0);
  await add.click();await dialog.getByLabel("Account name",{exact:true}).fill("Fixture savings");await dialog.getByLabel("Institution",{exact:true}).fill("Fixture Bank");await dialog.getByLabel("Account currency",{exact:true}).selectOption("INR");await dialog.getByLabel("Last four digits (optional)").fill("1234");await dialog.getByRole("button",{name:"Create account",exact:true}).click();assert.equal(posts,0);
  await dialog.getByRole("checkbox").check();await layout(p,320);await p.screenshot({path:out+"/account-create-mobile.png"});await dialog.getByRole("button",{name:"Create account",exact:true}).click();await dialog.getByRole("alert").waitFor();assert.equal(posts,1);
  await dialog.getByRole("button",{name:"Create account",exact:true}).click();await dialog.waitFor({state:"hidden"});await p.getByText("Fixture savings",{exact:true}).waitFor();await p.getByText(/Fixture Bank.*Bank account.*INR.*1234/).waitFor();assert.equal(posts,2);
  await p.getByLabel("Search accounts").fill("not found");await p.getByText("No accounts match these filters.").waitFor();await p.getByRole("button",{name:"Clear filters"}).click();await p.getByText("Fixture savings",{exact:true}).waitFor();await p.getByLabel("Filter by type").selectOption("card");await p.getByText("No accounts match these filters.").waitFor();await p.getByRole("button",{name:"Clear filters"}).click();await p.getByLabel("Filter by currency").selectOption("INR");await p.getByText("Fixture savings",{exact:true}).waitFor();
  await p.reload();await p.getByText("Fixture savings",{exact:true}).waitFor();await layout(p,390);await layout(p,1440);await p.screenshot({path:out+"/accounts-desktop.png"});await p.close();
 });
 await check("account metadata edit, stale rejection, refresh and persistence",async()=>{
  const p=await pageFor(false,"dark");let account={id:acct,name:"Original fixture",institution:"Fixture bank",currency:"INR",type:"bank",masked_identifier:"1234",owner_confirmed:1,revision:1},patches=0;
  await p.route("**/api/v1/ledger/accounts",r=>r.fulfill({json:{accounts:[account]}}));
  await p.route("**/api/v1/ledger/accounts/"+acct,async r=>{assert.equal(r.request().method(),"PATCH");assert.equal(r.request().headers()["x-smartspend-request"],"1");const body=r.request().postDataJSON();patches++;assert.deepEqual(Object.keys(body).sort(),["institution","name","reason","revision"]);assert.equal(body.revision,account.revision);if(patches===1){account={...account,revision:2};return r.fulfill({status:409,json:{code:"ACCOUNT_STALE"}})}account={...account,name:body.name,institution:body.institution,revision:account.revision+1};return r.fulfill({json:{account,changed:true}})});
  await p.goto(url+"#accounts");const edit=p.getByRole("button",{name:"Edit Original fixture",exact:true});await edit.click();const dialog=p.getByRole("dialog",{name:"Edit account details"});await dialog.waitFor();await p.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});
  await edit.click();await dialog.getByLabel("Account name",{exact:true}).fill("Renamed fixture");await dialog.getByRole("button",{name:"Save changes"}).click();assert.equal(patches,0);
  await dialog.getByLabel("Reason for edit").fill("Correct display label");await dialog.getByRole("button",{name:"Save changes"}).click();await dialog.getByRole("alert").waitFor();assert.equal(patches,1);
  await dialog.getByRole("button",{name:"Close",exact:true}).click();await dialog.waitFor({state:"hidden"});await edit.click();await dialog.getByLabel("Account name",{exact:true}).fill("Renamed fixture");await dialog.getByLabel("Institution",{exact:true}).fill("Updated bank");await dialog.getByLabel("Reason for edit").fill("Correct display label");await layout(p,320);await dialog.getByRole("button",{name:"Save changes"}).click();await dialog.waitFor({state:"hidden"});await p.getByText("Renamed fixture",{exact:true}).waitFor();assert.equal(patches,2);await p.reload();await p.getByText("Renamed fixture",{exact:true}).waitFor();await p.getByText(/Updated bank.*INR.*1234/).waitFor();await layout(p,1440);await p.close();
 });
 await check("account pagination and reversible archival controls",async()=>{
  const p=await pageFor(false,"light"),rows=Array.from({length:205},(_,i)=>({id:"00000000-0000-4000-8000-"+String(i+1).padStart(12,"0"),name:"Fixture "+String(i+1).padStart(3,"0"),institution:"Fixture bank",type:"bank",currency:"INR",masked_identifier:null,owner_confirmed:1,revision:1,archived:0}));
  const target=rows[204];let page2=0,patches=0;
  await p.route("**/api/v1/ledger/accounts**",r=>{const u=new URL(r.request().url());if(r.request().method()==="GET"){if(u.searchParams.has("after")){assert.equal(u.searchParams.get("after"),rows[199].id);page2++;return r.fulfill({json:{accounts:rows.slice(200),next:null}})}return r.fulfill({json:{accounts:rows.slice(0,200),next:rows[199].id}})}assert.equal(r.request().method(),"PATCH");const body=r.request().postDataJSON();assert.equal(body.revision,target.revision);assert.equal(body.archived,patches===0);patches++;target.archived=Number(body.archived);target.revision++;return r.fulfill({json:{account:target,changed:true}})});
  await p.goto(url+"#accounts");await p.getByText("Fixture 205",{exact:true}).waitFor();assert.ok(page2>=1);await p.getByLabel("Search accounts").fill("Fixture 205");
  await p.getByRole("button",{name:"Archive Fixture 205"}).click();let dialog=p.getByRole("dialog",{name:"Archive account"});await dialog.getByLabel("Reason for edit").fill("Archive synthetic fixture");await dialog.getByRole("button",{name:"Archive account",exact:true}).click();await dialog.waitFor({state:"hidden"});
  await p.getByRole("button",{name:"Restore Fixture 205"}).waitFor();await p.getByLabel("Account status").selectOption("active");await p.getByText("No accounts match these filters.").waitFor();await p.getByLabel("Account status").selectOption("archived");await p.getByRole("button",{name:"Restore Fixture 205"}).click();
  dialog=p.getByRole("dialog",{name:"Restore account"});await dialog.getByLabel("Reason for edit").fill("Restore synthetic fixture");await dialog.getByRole("button",{name:"Restore account",exact:true}).click();await dialog.waitFor({state:"hidden"});await p.getByLabel("Account status").selectOption("all");await p.getByRole("button",{name:"Archive Fixture 205"}).waitFor();assert.equal(patches,2);await layout(p,320);await layout(p,1440);await p.close();
 });
 await check("populated document workbench and live mapping sample",async()=>{
  const doc={...payloads["/documents"].documents[0],status:"needs_mapping"};
  const makeRow=(id,cells,i)=>({id,cells,locator:{kind:"csv",record:i,offset:i*100,end:i*100+50},issues:[],disposition:"pending"});
  const rows=[makeRow("header",["Date","Description","Amount"],1),makeRow("raw-1",["2026-11-03","Sample purchase","-240.00"],2)];
  await w.route("**/api/v1/documents",r=>r.fulfill({json:{documents:[doc,{...doc,id:"committed-fixture",filename:"Completed fixture.csv",status:"committed"}],next:null}}));
  await w.route("**/api/v1/documents/sample-doc/preview?*",r=>r.fulfill({json:{document:doc,rows,next:null}}));
  await w.route("**/api/v1/ledger/documents/sample-doc/mapping",r=>r.fulfill({json:{mapping:null}}));
  await w.goto(url+"#documents");await w.getByText("Completed fixture.csv",{exact:true}).waitFor();
  assert.equal(await w.locator(".document-row").filter({hasText:"Completed fixture.csv"}).locator('.doc-step[data-state="done"]').count(),4);
  await w.locator(".document-row").filter({hasText:doc.filename}).getByRole("button",{name:"Preview rows"}).click();await w.getByRole("region",{name:"Source preview"}).waitFor();
  await w.getByLabel("Statement account",{exact:true}).selectOption(acct);
  const sample=w.getByLabel("Live mapping preview");await sample.getByText("INR -240.00",{exact:true}).waitFor();
  assert.equal(await w.locator("tr[data-header-row=true]").count(),1);assert.equal(await w.locator(".workbench-grid").evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length),2);
  await w.getByRole("button",{name:"+ New account",exact:true}).click();const modal=w.getByRole("dialog",{name:"Create an account"});await modal.waitFor();await w.keyboard.press("Escape");await modal.waitFor({state:"hidden"});
  let mappedId="";await w.route("**/api/v1/ledger/accounts",r=>{if(r.request().method()==="GET")return r.fulfill({json:opts});const body=r.request().postDataJSON();mappedId=body.id;assert.equal(body.name,"Mapping fixture");assert.equal(body.ownerConfirmed,true);return r.fulfill({status:201,json:{account:{id:mappedId,name:body.name,institution:body.institution,type:body.type,currency:body.currency,masked_identifier:null,owner_confirmed:1}}})});
  await w.getByRole("button",{name:"+ New account",exact:true}).click();await modal.getByLabel("Account name",{exact:true}).fill("Mapping fixture");await modal.getByLabel("Institution",{exact:true}).fill("Fixture bank");await modal.getByLabel("Account currency",{exact:true}).selectOption("INR");await modal.getByRole("checkbox").check();await modal.getByRole("button",{name:"Create account",exact:true}).click();await modal.waitFor({state:"hidden"});assert.ok(mappedId);assert.equal(await w.getByLabel("Statement account",{exact:true}).inputValue(),mappedId);await sample.getByText("INR -240.00",{exact:true}).waitFor();
  await layout(w,390);assert.equal(await w.locator(".workbench-grid").evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length),1);
 });
 await check("populated review triage and explicit approval reason",async()=>{
  const r={raw_id:"raw-1",document_id:"sample-doc",version:1,disposition:"candidate",transaction_date:"2026-11-03",description:"Ready fixture",amount:"-240.00",reason:null,balance_status:"passed",currency:"INR",filename:"Fixture.csv",source:{cells:["Original cell"]},locator:{kind:"csv",record:2},linked_type:null};
  await w.route("**/api/v1/review/queue?*",route=>route.fulfill({json:{rows:[r,{...r,raw_id:"raw-2",description:"Blocked fixture",balance_status:"failed"},{...r,raw_id:"raw-3",description:null,disposition:"invalid",amount:null,balance_status:"unavailable"}],next:null}}));
  await w.goto(url+"#review");await w.getByRole("button",{name:"Ready (2)",exact:true}).click();assert.equal(await w.getByRole("heading",{name:"Blocked fixture",exact:true}).count(),0);await w.getByRole("button",{name:"Balance blocked (1)",exact:true}).click();await w.getByRole("heading",{name:"Blocked fixture",exact:true}).waitFor();assert.ok(await w.getByRole("button",{name:"Approve reviewed row"}).isDisabled());
  await w.getByRole("button",{name:"All (3)",exact:true}).click();const ready=w.locator(".review-item").filter({hasText:"Ready fixture"});await ready.getByLabel("Economic type").selectOption("purchase");assert.ok(await ready.getByRole("button",{name:"Approve reviewed row"}).isDisabled());await ready.getByRole("button",{name:"Verified against statement",exact:true}).click();assert.ok(await ready.getByRole("button",{name:"Approve reviewed row"}).isEnabled());await layout(w,390);
 });
 await check("populated rule preview is current-page estimate",async()=>{
  const r={...a,revision:1,transaction_revision:1,source:null,category_id:null,merchant:null,explanation:null,suggestion:{categoryId:"shopping",merchant:"Sample merchant",paymentMethod:"card",explanation:"Fixture",review:true}};
  await w.route("**/api/v1/classification/preview?*",route=>route.fulfill({json:{version:1,rows:[r],next:null}}));
  await w.goto(url+"#rules");await w.getByText("First record",{exact:false}).first().waitFor();await w.getByLabel("Narration pattern").fill("First record");await w.getByText(/1 matching transaction on current page/).waitFor();await w.getByLabel("Narration pattern").fill("no match");await w.getByText(/0 matching transactions on current page/).waitFor();await layout(w,390);
 });
 await w.close();
 await check("macOS dock routes, proximity, history, motion and mobile",async()=>{
  const p=await pageFor(false,"dark");await p.emulateMedia({reducedMotion:"no-preference"});await p.goto(url+"#overview");
  const nav=p.getByRole("navigation",{name:"Main navigation"});
  await nav.getByRole("link",{name:"Overview",exact:true}).waitFor();assert.equal(await nav.getByRole("link").count(),10);
  const a=nav.getByRole("link",{name:"Analytics",exact:true}),neighbor=nav.getByRole("link",{name:"Transactions",exact:true});
  const before=await a.boundingBox();await a.hover();await p.waitForFunction(()=>parseFloat(document.querySelector('.dock-link[href="#analytics"]').style.getPropertyValue("--dock-scale"))>1.4);
  assert.ok(await neighbor.evaluate(el=>parseFloat(el.style.getPropertyValue("--dock-scale"))>1));assert.deepEqual(await a.boundingBox(),before);
  await p.screenshot({path:out+"/dock-hover.png"});await a.click();await p.getByRole("heading",{name:"Analytics",level:1}).waitFor();assert.equal(await a.getAttribute("aria-current"),"page");
  await nav.getByRole("link",{name:"Documents",exact:true}).click();await p.getByRole("heading",{name:"Documents",level:1}).waitFor();
  await p.goBack();await p.getByRole("heading",{name:"Analytics",level:1}).waitFor();assert.equal(await a.getAttribute("aria-current"),"page");
  await nav.getByRole("link",{name:"Settings",exact:true}).click();await p.getByRole("heading",{name:"Appearance",exact:true}).waitFor();
  await p.getByRole("radio",{name:"Reduce motion",exact:true}).check();await a.hover();assert.equal(await a.locator(".dock-tile").evaluate(el=>getComputedStyle(el).transform),"none");
  await layout(p,320);assert.ok(await nav.evaluate(el=>[...el.querySelectorAll("a")].every(a=>{const b=a.getBoundingClientRect();return b.width>=44&&b.height>=44&&b.left>=0&&b.right<=innerWidth&&b.bottom<=innerHeight})));
  await nav.getByRole("link",{name:"Documents",exact:true}).click();await p.getByRole("heading",{name:"Documents",level:1}).waitFor();await p.screenshot({path:out+"/dock-mobile.png"});await p.close();
 });
 await check("hamburger preference, drawer accessibility, persistence and responsive navigation",async()=>{
  const p=await pageFor(false,"dark");await p.goto(url+"#settings");await p.getByRole("heading",{name:"Appearance",exact:true}).waitFor();
  await p.getByRole("radio",{name:"Hamburger menu",exact:true}).check();
  const trigger=p.getByRole("button",{name:"Toggle navigation"}),drawer=p.getByRole("dialog",{name:"Navigation",exact:true});
  await trigger.waitFor();assert.equal(await p.locator(".workspace-dock").count(),0);assert.equal(await p.locator(".sidebar").count(),0);
  assert.equal(await p.locator(".app-body").evaluate(el=>getComputedStyle(el).marginLeft),"0px");
  await trigger.focus();await trigger.press("Enter");await drawer.waitFor();assert.equal(await trigger.getAttribute("aria-expanded"),"true");assert.equal(await drawer.getByRole("link").count(),10);
  assert.equal(await drawer.getByRole("link",{name:"Settings",exact:true}).getAttribute("aria-current"),"page");await p.keyboard.press("Escape");await drawer.waitFor({state:"hidden"});await p.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Toggle navigation");
  await trigger.click();await drawer.waitFor();await p.mouse.click(1000,100);await drawer.waitFor({state:"hidden"});
  await p.reload();await trigger.waitFor();assert.ok(await p.getByRole("radio",{name:"Hamburger menu",exact:true}).isChecked());
  for(const width of [320,390,768,1440]){await layout(p,width);await trigger.click();await drawer.waitFor();const bounds=await drawer.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1);await drawer.getByRole("link",{name:"Profile",exact:true}).click();await p.getByRole("heading",{name:"Profile",level:1,exact:true}).waitFor();await drawer.waitFor({state:"hidden"});await p.waitForFunction(()=>document.activeElement?.id==="main-content");await trigger.click();await drawer.getByRole("link",{name:"Settings",exact:true}).click();await p.getByRole("heading",{name:"Appearance",exact:true}).waitFor();}
  await trigger.click();await drawer.waitFor();await p.screenshot({path:out+"/hamburger-desktop.png"});await drawer.getByRole("button",{name:"Close navigation"}).click();await drawer.waitFor({state:"hidden"});
  await p.getByRole("radio",{name:"macOS-style dock",exact:true}).check();await p.locator(".workspace-dock").waitFor();assert.equal(await trigger.count(),0);
  await p.getByRole("radio",{name:"Icon rail",exact:true}).check();await p.locator(".sidebar").waitFor();await p.close();
 });
 await check("sidebar GooeyNav effect across groups, history and motion fallback",async()=>{
  const p=await pageFor(false,"dark");await p.emulateMedia({reducedMotion:"no-preference"});await p.goto(url+"#overview");
  await p.goto(url+"#settings");await p.getByRole("radio",{name:"Icon rail",exact:true}).check();await p.goto(url+"#overview");
  const nav=p.getByRole("navigation",{name:"Main navigation"}),layer=nav.locator(".sidebar-gooey-layer");
  await p.waitForFunction(()=>document.querySelector(".sidebar-gooey")?.dataset.gooeyReady==="true");
  assert.equal(await p.locator(".app-main nav").count(),0);assert.equal(await nav.getByRole("link").count(),10);
  const aligned=async()=>{await p.waitForFunction(()=>{const el=document.querySelector('.sidebar-gooey'),a=el?.querySelector('a[aria-current="page"]'),r=el?.querySelector('.sidebar-gooey-pill');if(!a||!r||el.querySelector('.sidebar-gooey-layer')?.dataset.animating)return false;const x=a.getBoundingClientRect(),y=r.getBoundingClientRect();return Math.abs(x.x-y.x)<1&&Math.abs(x.y-y.y)<1&&Math.abs(x.width-y.width)<1&&Math.abs(x.height-y.height)<1});return true};
  assert.ok(await aligned());
  await nav.getByRole("link",{name:"Analytics",exact:true}).click();await p.getByRole("heading",{name:"Analytics",level:1}).waitFor();assert.equal(await nav.getByRole("link",{name:"Analytics",exact:true}).getAttribute("aria-current"),"page");
  await p.waitForFunction(()=>document.querySelector(".sidebar-gooey-layer")?.dataset.animating==="true");assert.equal(await layer.locator("circle").count(),15);
  await nav.getByRole("link",{name:"Documents",exact:true}).click();await p.getByRole("heading",{name:"Documents",level:1}).waitFor();
  await p.waitForFunction(()=>!document.querySelector(".sidebar-gooey-layer")?.dataset.animating);assert.ok(await aligned());
  await p.screenshot({path:out+"/sidebar-gooey.png"});await p.goBack();await p.getByRole("heading",{name:"Analytics",level:1}).waitFor();
  await nav.getByRole("link",{name:"Settings",exact:true}).click();await p.getByRole("heading",{name:"Appearance",exact:true}).waitFor();
  await p.getByRole("radio",{name:"Icon rail",exact:true}).check();await p.waitForFunction(()=>!document.querySelector(".sidebar-gooey-layer")?.dataset.animating);assert.ok(await aligned());
  await p.getByRole("radio",{name:"Reduce motion",exact:true}).check();assert.equal(await layer.isVisible(),false);
  await nav.getByRole("link",{name:"Overview",exact:true}).click();await p.getByRole("heading",{name:"Overview",level:1}).waitFor();assert.equal(await layer.getAttribute("data-animating"),null);
  await layout(p,320);await p.getByRole("button",{name:"Toggle navigation"}).click();await nav.getByRole("link",{name:"Documents",exact:true}).click();await p.getByRole("heading",{name:"Documents",level:1}).waitFor();assert.equal(await p.getByRole("button",{name:"Toggle navigation"}).getAttribute("aria-expanded"),"false");await p.close();
 });
 await check("default ambient background follows pointer and respects motion settings",async()=>{
  const p=await pageFor(false,"dark");await p.emulateMedia({reducedMotion:"no-preference"});await p.goto(url+"#overview");await p.getByRole("button",{name:"Export CSV"}).waitFor();
  const body=p.locator(".app-body");assert.ok((await body.evaluate(el=>getComputedStyle(el).backgroundImage)).includes("radial-gradient"));const b=await body.boundingBox();
  await p.mouse.move(b.x+b.width*.25,150);await p.waitForFunction(()=>parseFloat(document.querySelector(".app-body").style.getPropertyValue("--ambient-x"))<35);
  await p.mouse.move(b.x+b.width*.8,180);await p.waitForFunction(()=>parseFloat(document.querySelector(".app-body").style.getPropertyValue("--ambient-x"))>70);
  await p.screenshot({path:out+"/ambient-workspace.png"});await p.emulateMedia({reducedMotion:"reduce"});await p.waitForFunction(()=>!document.querySelector(".app-body").style.getPropertyValue("--ambient-x"));await layout(p,320);await p.close();
  const auth=await pageFor(true,"dark");await auth.emulateMedia({reducedMotion:"no-preference"});await auth.goto(url);await auth.getByRole("heading",{name:"Welcome back"}).waitFor();const art=auth.locator(".auth-art");assert.ok((await art.evaluate(el=>getComputedStyle(el,"::before").backgroundImage)).includes("radial-gradient"));const a=await art.boundingBox();await auth.mouse.move(a.x+a.width*.65,a.y+a.height*.3);await auth.waitForFunction(()=>!!document.querySelector(".auth-art").style.getPropertyValue("--scene-x"));await auth.screenshot({path:out+"/ambient-login.png"});await auth.close();
 });
 await check("branded favicon, site-first titles and consistent gear icons",async()=>{
  const p=await pageFor(false,"dark");await p.goto(url+"#settings");await p.getByRole("heading",{name:"Appearance",exact:true}).waitFor();
  await p.waitForFunction(()=>document.title==="SmartSpend · Settings");
  const favicon=await p.evaluate(async()=>{const link=document.querySelector('link[rel="icon"]'),response=await fetch(link.href),img=new Image();img.src=link.href;await img.decode();return {href:new URL(link.href).pathname,status:response.status,mime:response.headers.get("content-type"),width:img.naturalWidth,height:img.naturalHeight}});
  assert.equal(favicon.href,"/favicon.svg");assert.equal(favicon.status,200);assert.match(favicon.mime,/image\/svg\+xml/);assert.equal(favicon.width,48);assert.equal(favicon.height,48);
  const gear=await p.locator('#workspace-navigation a[href="#settings"] svg path').getAttribute("d");assert.ok(gear.includes("M15 12a3 3"));
  await p.getByRole("button",{name:"Account menu"}).hover();assert.equal(await p.locator('#profile-dropdown a[href="#settings"] svg path').getAttribute("d"),gear);
  await p.goto(url+"#analytics");await p.waitForFunction(()=>document.title==="SmartSpend · Analytics");await p.close();
  const auth=await pageFor(true,"light");await auth.goto(url);await auth.waitForFunction(()=>document.title==="SmartSpend · Sign in");await auth.getByRole("button",{name:"Create account",exact:true}).click();await auth.waitForFunction(()=>document.title==="SmartSpend · Create account");await auth.getByRole("button",{name:"Back to sign in"}).click();await auth.getByRole("button",{name:"Forgot password?"}).click();await auth.waitForFunction(()=>document.title==="SmartSpend · Forgot password");await auth.close();
 });
 await check("account dropdown hover, keyboard and mobile disclosure",async()=>{
  const p=await pageFor(false,"dark");await p.goto(url+"#overview");const button=p.getByRole("button",{name:"Account menu"}),menu=p.locator("#profile-dropdown");
  await button.hover();await menu.waitFor();assert.equal(await button.getAttribute("aria-expanded"),"true");assert.equal(await menu.getByRole("button",{name:"Sign out",exact:true}).count(),0);
  await menu.getByRole("link",{name:"My profile"}).hover();assert.ok(await menu.isVisible());await p.locator(".page-heading").hover();await menu.waitFor({state:"hidden"});
  await button.focus();await button.press("ArrowDown");await menu.waitFor();await p.waitForFunction(()=>document.activeElement?.textContent==="My profile");await p.keyboard.press("Escape");await menu.waitFor({state:"hidden"});assert.equal(await button.evaluate(el=>document.activeElement===el),true);
  await layout(p,320);await button.click();await menu.waitFor();const b=await menu.boundingBox();assert.ok(b.x>=0&&b.x+b.width<=321);await menu.getByRole("link",{name:"Settings",exact:true}).click();await p.getByRole("heading",{name:"Appearance",exact:true}).waitFor();await menu.waitFor({state:"hidden"});await p.close();
 });
 await check("authenticated profile metadata, recovery and sign-out",async()=>{
  const p=await pageFor(false,"dark"),origin="https://abcdefghijklmnopqrst.supabase.co",key="sb_publishable_fixture_fixture_fixture",id="00000000-0000-4000-8000-000000000002";
  let user={id,aud:"authenticated",role:"authenticated",email:"profile@example.test",email_confirmed_at:"2026-12-01T12:00:00Z",created_at:"2026-12-01T12:00:00Z",last_sign_in_at:"2026-12-07T10:00:00Z",app_metadata:{provider:"google",providers:["google"]},user_metadata:{full_name:"Fixture User"},identities:[{id,user_id:id,identity_id:id,provider:"google",identity_data:{},created_at:"2026-12-01T12:00:00Z"}]};
  const exp=Math.floor(Date.now()/1000)+3600;
  const token=[Buffer.from(JSON.stringify({alg:"HS256",typ:"JWT"})).toString("base64url"),Buffer.from(JSON.stringify({sub:id,exp,aud:"authenticated",role:"authenticated",iat:exp-3600})).toString("base64url"),"fixture"].join(".");
  const session={access_token:token,refresh_token:"fixture-refresh",token_type:"bearer",expires_in:3600,expires_at:exp,user};
  await p.addInitScript(({session})=>{if(!sessionStorage.getItem("profile-fixture-initialized")){localStorage.setItem("smartspend-abcdefghijklmnopqrst.supabase.co",JSON.stringify(session));sessionStorage.setItem("profile-fixture-initialized","1")}}, {session});
  let updates=0,resets=0,logouts=0,rejectUpdate=true,rejectLogout=true;
  await p.route("**/api/v1/health/ready",r=>r.fulfill(r.request().headers().authorization?{json:{status:"ready",mode:"supabase"}}:{status:401,json:{mode:"supabase",auth:{url:origin,key}}}));
  await p.route(origin+"/auth/v1/**",async r=>{
   const req=r.request(),u=new URL(req.url()),method=req.method(),headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,PUT,POST,OPTIONS"};
   if(method==="OPTIONS")return r.fulfill({status:204,headers});
   if(u.pathname.endsWith("/user")&&method==="GET")return r.fulfill({headers,json:user});
   if(u.pathname.endsWith("/user")&&method==="PUT"){updates++;const data=req.postDataJSON();assert.equal(data.data.display_name,"Updated Fixture");if(rejectUpdate)return r.fulfill({status:422,headers,json:{code:"validation_failed",msg:"Fixture rejection"}});user={...user,user_metadata:{...user.user_metadata,...data.data}};return r.fulfill({headers,json:user})}
   if(u.pathname.endsWith("/recover")&&method==="POST"){resets++;assert.equal(req.postDataJSON().email,user.email);assert.equal(u.searchParams.get("redirect_to"),new URL(url).origin+"/auth/callback?flow=recovery");return r.fulfill({headers,json:{}})}
   if(u.pathname.endsWith("/logout")&&method==="POST"){logouts++;assert.equal(u.searchParams.get("scope"),"local");if(rejectLogout)return r.fulfill({status:422,headers,json:{code:"validation_failed",msg:"Fixture sign-out rejection"}});return r.fulfill({status:204,headers})}
   unexpected.push("profile-auth:"+method+":"+u.pathname);return r.fulfill({status:404,headers,json:{code:"not_found"}});
  });
  await p.goto(url+"#overview");await p.getByRole("button",{name:"Account menu"}).hover();await p.locator("#profile-dropdown").getByText("profile@example.test",{exact:true}).waitFor();await p.locator("#profile-dropdown").getByRole("link",{name:"My profile"}).click();await p.getByRole("heading",{name:"Personal details"}).waitFor();await p.getByRole("heading",{name:"Fixture User"}).waitFor();assert.equal(await p.getByText("Google",{exact:true}).count(),1);
  await p.getByLabel("Display name").fill("Updated Fixture");await p.getByRole("button",{name:"Save profile"}).click();const rejection=p.locator(".profile-screen").getByRole("alert");await rejection.waitFor();assert.ok((await rejection.innerText()).trim().length>0);assert.equal(updates,1);assert.equal(await p.getByRole("heading",{name:"Fixture User"}).count(),1);rejectUpdate=false;await p.getByRole("button",{name:"Save profile"}).click();await p.getByText("Display name saved to your account.",{exact:true}).waitFor();await p.getByRole("heading",{name:"Updated Fixture"}).waitFor();assert.equal(updates,2);
  await p.getByRole("button",{name:"Send reset email"}).click();await p.getByText(/Password reset requested/).waitFor();assert.ok(await p.getByRole("button",{name:/Retry in/}).isDisabled());assert.equal(resets,1);
  await layout(p,320);await p.screenshot({path:out+"/profile-mobile.png",fullPage:true});await layout(p,1440);await p.screenshot({path:out+"/profile-desktop.png",fullPage:true});
  await p.locator(".profile-session").getByRole("button",{name:"Sign out",exact:true}).click();await p.getByRole("button",{name:"Cancel",exact:true}).click();assert.equal(logouts,0);
  await p.getByRole("button",{name:"Account menu"}).hover();const menu=p.locator("#profile-dropdown");await menu.getByText("Updated Fixture",{exact:true}).waitFor();await p.screenshot({path:out+"/profile-dropdown.png"});
  await menu.getByRole("button",{name:"Sign out",exact:true}).click();await p.getByRole("heading",{name:"Welcome back"}).waitFor();
  for(let i=0;i<40&&logouts<1;i++)await p.waitForTimeout(25);assert.equal(logouts,1);assert.equal(await p.evaluate(()=>localStorage.getItem("smartspend-abcdefghijklmnopqrst.supabase.co")),null);
  // Local scope removes the browser session before server-side revocation.
  rejectLogout=false;await p.evaluate(s=>localStorage.setItem("smartspend-abcdefghijklmnopqrst.supabase.co",JSON.stringify(s)),{...session,user});await p.goto(url+"#overview");await p.reload();await p.getByRole("button",{name:"Account menu"}).hover();await menu.getByRole("button",{name:"Sign out",exact:true}).click();await p.getByRole("heading",{name:"Welcome back"}).waitFor();for(let i=0;i<40&&logouts<2;i++)await p.waitForTimeout(25);assert.equal(logouts,2);assert.equal(await p.evaluate(()=>localStorage.getItem("smartspend-abcdefghijklmnopqrst.supabase.co")),null);await p.close();
 });
 await check("automatic historical FX and consolidated report with exact fixture rates",async()=>{
  const p=await pageFor(false,"light");let calls=0;
  const usd={...row,id:"usd-fixture",currency:"USD",amount:"-10.00",netExpense:"10.00",income:"0.00",transaction_date:"2026-11-03",account_id:"usd",account_name:"USD fixture"};
  await p.route("**/api/v1/analytics/options",r=>r.fulfill({json:{...opts,accounts:[...opts.accounts,{id:"usd",name:"USD fixture",currency:"USD",type:"bank",masked_identifier:null}]}}));
  await p.route("**/api/v1/analytics/summary?*",r=>{const c=new URL(r.request().url()).searchParams.get("currency");return r.fulfill({json:c==="USD"?{...payloads["/analytics/summary"],currency:"USD",summary:{...payloads["/analytics/summary"].summary,netExpense:"10.00"}}:payloads["/analytics/summary"]})});
  await p.route("**/api/v1/analytics/transactions?*",r=>r.fulfill({json:{version:1,rows:[new URL(r.request().url()).searchParams.get("currency")==="USD"?usd:row],next:null}}));
  await p.route("https://api.frankfurter.dev/v2/rates?*",r=>{calls++;const u=new URL(r.request().url());assert.equal(u.searchParams.get("from"),"2026-11-03");assert.equal(u.searchParams.get("to"),"2026-11-03");assert.equal(r.request().headers().authorization,undefined);const base=u.searchParams.get("base"),quote=u.searchParams.get("quotes");return r.fulfill({headers:{"access-control-allow-origin":"*"},json:[{base,quote,date:"2026-11-03",rate:base==="USD"?80:0.0125}]})});
  await p.goto(url+"#analytics");await p.getByRole("button",{name:"Fetch historical rates"}).click();await p.getByText("USD 3.00",{exact:true}).waitFor();
  await p.getByRole("button",{name:"Calculate consolidated report"}).click();const panel=p.locator(".panel").filter({has:p.getByRole("heading",{name:"Consolidated currency report"})});await panel.getByText("INR 1040.00",{exact:true}).waitFor();assert.equal(calls,2);
  const dl=p.waitForEvent("download");await p.getByRole("button",{name:"Download consolidated report"}).click();assert.match((await dl).suggestedFilename(),/consolidated-INR/);
  await layout(p,390);await layout(p,1440);await p.close();
 });
 await check("browser planning budget progress, goals, persistence and clear",async()=>{
  const p=await pageFor(false,"dark");await p.goto(url+"#analytics");await p.getByLabel("Budget month").fill("2026-11");await p.getByLabel("Monthly limit").fill("1000");await p.getByRole("button",{name:"Save budget"}).click();await p.getByRole("button",{name:"Check monthly spending"}).click();await p.getByText("INR 760.00",{exact:true}).waitFor();
  await p.getByRole("button",{name:"Add savings goal"}).click();await p.getByLabel("Goal name").fill("Fixture reserve");await p.getByLabel("Target amount").fill("10000");await p.getByLabel("Saved so far").fill("2500");await p.getByRole("button",{name:"Save goal"}).click();await p.getByText("INR 7500.00 remaining",{exact:true}).waitFor();await layout(p,320);await p.reload();await p.getByText("Fixture reserve",{exact:true}).waitFor();
  await p.getByRole("button",{name:"Edit goal"}).click();await p.getByLabel("Saved so far").fill("10000");await p.getByRole("button",{name:"Save goal"}).click();await p.getByText("Goal reached",{exact:true}).waitFor();
  await p.getByRole("button",{name:"Clear browser planning data"}).click();await p.getByRole("button",{name:"Confirm clear plans"}).click();assert.equal(await p.getByText("Fixture reserve",{exact:true}).count(),0);await p.close();
 });
 await check("manual entry creates explicit verified CSV source and stages without approval",async()=>{
  const p=await pageFor(false,"light");let doc=null,staged=[],uploads=0,creates=0;
  await p.route("**/api/v1/documents**",async r=>{const u=new URL(r.request().url()),path=u.pathname.slice(7),method=r.request().method();if(path==="/documents"&&method==="GET")return r.fulfill({json:{documents:doc?[doc]:[],next:null}});if(path==="/documents"&&method==="POST"){const body=r.request().postDataJSON();assert.match(body.filename,/^manual-entry-[a-f0-9-]{36}\.csv$/);assert.equal(body.format,"csv");creates++;doc={id:"manual-fixture",filename:body.filename,mime:"text/csv",byte_size:body.size,sha256:null,expected:body.sha256,status:"uploading",revision:1};return r.fulfill({json:{document:doc,resumed:false}})}if(path.endsWith("/chunks")&&method==="GET")return r.fulfill({json:{document:doc,chunks:[],chunkSize:131072}});if(path.endsWith("/chunks/0")&&method==="PUT"){uploads++;const raw=r.request().postDataBuffer();assert.equal(createHash("sha256").update(raw).digest("hex"),doc.expected);assert.ok(raw.toString().includes("User-entered (not a bank statement)"));return r.fulfill({json:{}})}if(path.endsWith("/finalize")){doc.sha256=doc.expected;doc.status="verified";return r.fulfill({json:{document:doc}})}if(path.endsWith("/staging")){staged.push(...r.request().postDataJSON());return r.fulfill({json:{}})}if(path.endsWith("/staging/complete")){assert.equal(r.request().postDataJSON().count,2);doc.status="needs_mapping";return r.fulfill({json:{}})}if(path.endsWith("/preview"))return r.fulfill({json:{document:doc,rows:staged.map((x,i)=>({...x,id:"manual-row-"+i,disposition:"pending"})),next:null}});if(path==="/documents/manual-fixture")return r.fulfill({json:{document:doc}});return r.fulfill({status:404,json:{code:"NOT_AVAILABLE"}})});
  await p.route("**/api/v1/ledger/documents/manual-fixture/mapping",r=>r.fulfill({json:{mapping:null}}));
  await p.goto(url+"#documents");await p.getByText("Record a manual transaction",{exact:true}).click();await p.getByLabel("Manual transaction date").fill("2026-11-03");await p.getByLabel("Manual description").fill("Manual fixture");await p.getByLabel("Manual amount").fill("0");await p.getByRole("button",{name:"Stage manual entry"}).click();await p.getByText("Enter a positive amount; select the direction separately.").waitFor();assert.equal(creates,0);
  await p.getByLabel("Manual amount").fill("24.50");await p.getByRole("button",{name:"Stage manual entry"}).click();await p.getByText(/User-entered source/).waitFor();assert.equal(creates,1);assert.equal(uploads,1);assert.equal(staged[1].cells[2],"-24.50");await p.getByLabel("Statement account",{exact:true}).selectOption(acct);await p.getByLabel("Live mapping preview").getByText("INR -24.50",{exact:true}).waitFor();await p.close();
 });
 await check("real CSV and Excel browser extraction workers",async()=>{
  const p=await pageFor(false,"light");await p.goto(url+"#documents");
  const XLSX=await import("xlsx");const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([["Date","Description","Amount"],["2026-11-03","Fixture",-240]]),"Statement");
  const files=[{name:"fixture.csv",bytes:Array.from(Buffer.from("Date,Description,Amount\n2026-11-03,Fixture,-240.00\n"))},...["xls","xlsx"].map(ext=>({name:"fixture."+ext,bytes:Array.from(XLSX.write(book,{type:"buffer",bookType:ext==="xls"?"biff8":"xlsx"}))}))];
  const result=await p.evaluate(async(fixtures)=>{
   const {extractFile}=await import("/src/parsers/index.ts");
   const rows=[];for(const f of fixtures){const file=new File([new Uint8Array(f.bytes)],f.name);const parsed=await extractFile(file,()=>{},new AbortController().signal);rows.push({name:file.name,count:parsed.length,cells:parsed.flatMap(r=>r.cells)})}return rows;
  },files);
  assert.equal(result.length,3);for(const r of result){assert.ok(r.count>=2,r.name);assert.ok(r.cells.includes("Fixture"),r.name)}
  await p.close();
 });
 await check("missing PDF module shows reload and preserves verified source",async()=>{
  const p=await pageFor(false,"light");const pdf=await PDFDocument.create();const sheet=pdf.addPage();sheet.drawText("Date Description Amount",{x:50,y:700});sheet.drawText("2026-11-03 Fixture -240.00",{x:50,y:670});const bytes=Buffer.from(await pdf.save()),hash=createHash("sha256").update(bytes).digest("hex");const doc={id:"recover-pdf",filename:"Recovery fixture.pdf",mime:"application/pdf",byte_size:bytes.length,sha256:hash,status:"verified",revision:1};
  await p.route("**/api/v1/documents",r=>r.fulfill({json:{documents:[doc],next:null}}));await p.route("**/api/v1/documents/recover-pdf/chunks",r=>r.fulfill({json:{document:doc,chunks:[{ordinal:0,size:bytes.length,sha256:hash}],chunkSize:131072}}));await p.route("**/api/v1/documents/recover-pdf/chunks/0",r=>r.fulfill({body:bytes,contentType:"application/octet-stream"}));
  await p.route("**/src/parsers/pdf.ts*",r=>r.fulfill({status:404,body:"Not found",contentType:"text/plain"}));await p.goto(url+"#documents");await p.getByRole("button",{name:"Resume",exact:true}).click();await p.getByRole("button",{name:"Reload application",exact:true}).waitFor();assert.ok(await p.getByRole("button",{name:"Resume",exact:true}).isDisabled());assert.equal(await p.getByText(doc.filename,{exact:true}).count(),1);await p.unroute("**/src/parsers/pdf.ts*");
  let staged=0;await p.route("**/api/v1/documents/recover-pdf/staging",r=>{assert.equal(r.request().method(),"POST");staged+=r.request().postDataJSON().length;return r.fulfill({json:{}})});await p.route("**/api/v1/documents/recover-pdf/staging/complete",r=>{assert.equal(r.request().postDataJSON().count,staged);doc.status="needs_mapping";return r.fulfill({json:{}})});await p.route("**/api/v1/documents/recover-pdf",r=>r.fulfill({json:{document:doc}}));await p.route("**/api/v1/documents/recover-pdf/preview?*",r=>r.fulfill({json:{document:doc,rows:[],next:null}}));await p.route("**/api/v1/ledger/documents/recover-pdf/mapping",r=>r.fulfill({json:{mapping:null}}));
  await p.getByRole("button",{name:"Reload application",exact:true}).click();await p.getByRole("button",{name:"Resume",exact:true}).click();await p.getByText("Source rows ready for mapping.",{exact:true}).waitFor();assert.ok(staged>0);await p.close();
 });
}finally{await browser?.close();await server.close()}
const report={passed:checks.filter(x=>x.pass).length,total:checks.length,checks,errors,unexpected,writes,scope:"Actual current source rendered in isolated Chrome; mocked APIs and auth bootstrap, including two intercepted correction POSTs (one rejected and one successful); no actual provider login, remote calls or database writes."};
await writeFile(out+"/verification.json",JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(report.passed!==report.total||errors.length||unexpected.length||writes)process.exitCode=1;
