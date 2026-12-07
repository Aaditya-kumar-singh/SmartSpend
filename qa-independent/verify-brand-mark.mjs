// Isolated logo-only Chrome regression; all external requests blocked.
import assert from "node:assert/strict";
import {chromium} from "@playwright/test";
import {createServer} from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import {mkdir} from "node:fs/promises";
const out="release/brand-check";await mkdir(out,{recursive:true});
const server=await createServer({configFile:false,cacheDir:out+"/vite-cache",plugins:[react(),tailwind()],server:{host:"127.0.0.1",port:54495,strictPort:false,watch:null}});
let browser;let count=0;const errors=[];
try{
 await server.listen();const url=server.resolvedUrls.local[0];browser=await chromium.launch({channel:"chrome",headless:true});
 for(const theme of ["light","dark"]){
  const c=await browser.newContext({viewport:{width:1440,height:900},colorScheme:theme,reducedMotion:"reduce",serviceWorkers:"block"});
  await c.route("**/*",r=>{const u=new URL(r.request().url());if(u.origin!==new URL(url).origin)return r.abort();if(!u.pathname.startsWith("/api/v1/"))return r.continue();return r.fulfill({status:401,json:{mode:"supabase",auth:{url:"https://abcdefghijklmnopqrst.supabase.co",key:"sb_publishable_fixture_fixture_fixture"}}})});
  const p=await c.newPage();p.on("pageerror",e=>errors.push(e.message));await p.goto(url);await p.getByRole("heading",{name:"Welcome back"}).waitFor();
  const mark=p.locator("img.brand-mark");await mark.evaluate(el=>el.decode());assert.equal(await mark.getAttribute("src"),"/favicon.svg?v=2");
  for(const width of [320,1440]){await p.setViewportSize({width,height:900});const b=await mark.boundingBox();assert.ok(b.width>=26&&b.x>=0&&b.x+b.width<=width);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));count++}
  const asset=await p.evaluate(async()=>{const h=document.querySelector('link[rel="icon"]').href,r=await fetch(h);return {path:new URL(h).pathname,body:await r.text(),status:r.status,type:r.headers.get("content-type")}});
  assert.equal(asset.path,"/favicon.svg");assert.equal(asset.status,200);assert.match(asset.type,/image\/svg\+xml/);assert.ok(asset.body.includes("#173e32")&&asset.body.includes("#f3f6ed"));count++;
  await p.screenshot({path:out+"/login-"+theme+".png"});await c.close();
  const w=await browser.newContext({viewport:{width:1440,height:900},colorScheme:theme,reducedMotion:"reduce",serviceWorkers:"block"});await w.route("**/*",r=>{const u=new URL(r.request().url());if(u.origin!==new URL(url).origin)return r.abort();if(!u.pathname.startsWith("/api/v1/"))return r.continue();return r.fulfill({json:u.pathname.endsWith("/health/ready")?{status:"ready",mode:"local"}:{}})});
  const q=await w.newPage();q.on("pageerror",e=>errors.push(e.message));await q.goto(url+"#settings");await q.getByRole("heading",{name:"Appearance",exact:true}).waitFor();
  for(const mode of ["macOS-style dock","Icon rail","Hamburger menu"]){
   await q.getByRole("radio",{name:mode,exact:true}).check();
   if(mode==="Hamburger menu")await q.getByRole("button",{name:"Toggle navigation"}).click();
   const logo=q.locator("img.brand-mark:visible");await logo.waitFor();await logo.evaluate(el=>el.decode());assert.equal(await logo.getAttribute("src"),"/favicon.svg?v=2");assert.ok((await logo.boundingBox()).width>=26);count++;
   if(mode==="Hamburger menu")await q.getByRole("button",{name:"Close navigation"}).click();
  }
  await w.close();
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:count,total:12,pageErrors:errors,scope:"Isolated Chrome with mocked health/auth; no remote writes"}));
}finally{await browser?.close();await server.close()}
