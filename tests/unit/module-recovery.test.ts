import {describe,it,expect} from "vitest";
import {loadBrowserModule,ModuleUnavailableError,normalizeModuleError,moduleMessage} from "../../src/module-recovery";
import worker from "../../worker/index";
const db={} as D1Database;
describe("deployment asset recovery",()=>{
 it("loads an available module normally",async()=>expect(await loadBrowserModule(async()=>({ready:true}))).toEqual({ready:true}));
 it("replaces technical dynamic import errors without exposing URLs",async()=>{
  await expect(loadBrowserModule(async()=>{throw new TypeError("Failed to fetch dynamically imported module: https://example.test/assets/old.js")})).rejects.toThrow(moduleMessage);
 });
 it("retains genuine parser errors and cancellations",async()=>{
  const invalid=new Error("No extractable text on PDF pages 1");expect(normalizeModuleError(invalid)).toBe(invalid);
  const abort=new DOMException("Cancelled","AbortError");await expect(loadBrowserModule(async()=>{throw abort})).rejects.toBe(abort);
 });
 it("recognizes PDF worker bootstrap failures",()=>expect(normalizeModuleError(new Error("Setting up fake worker failed: Failed to fetch"))).toBeInstanceOf(ModuleUnavailableError));
 it("returns a non-cacheable real 404 for missing assets",async()=>{
  const r=await worker.request("https://example.test/assets/pdf-old.js",{}, {DB:db});
  expect(r.status).toBe(404);expect(r.headers.get("content-type")).toContain("text/plain");expect(r.headers.get("cache-control")).toBe("no-store");
 });
 it("serves the authentication callback shell without redirect or forwarding query parameters",async()=>{
  let requested="";
  const ASSETS={fetch:async(r:Request)=>{requested=r.url;return new Response("<html>shell</html>",{headers:{"content-type":"text/html","cache-control":"public"}})}} as unknown as Fetcher;
  const r=await worker.request("https://example.test/auth/callback?code=fixture&flow=recovery",{}, {DB:db,ASSETS});
  expect(requested).toBe("https://example.test/");expect(r.status).toBe(200);expect(r.headers.get("cache-control")).toBe("no-store");expect(await r.text()).toBe("<html>shell</html>");
 });
 it("fails safely when callback assets are unavailable",async()=>expect((await worker.request("https://example.test/auth/callback",{}, {DB:db})).status).toBe(503));
});
