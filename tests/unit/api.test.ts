import { describe,it,expect } from "vitest";
import app from "../../worker/index";
const mockDb=(n:number)=>({prepare:(q:string)=>({first:async()=>q.includes("sqlite_schema")?{n}:null,bind:(w:string)=>({first:async()=>({workspace_id:w})})})}) as unknown as D1Database;
const db=mockDb(29);
describe("local foundation API",()=>{
  it("fails closed without explicit local mode",async()=>expect((await app.request("http://localhost/api/v1/health/live",{}, {DB:db})).status).toBe(403));
  it("rejects remote hostname even in local mode",async()=>expect((await app.request("https://example.workers.dev/api/v1/health/live",{}, {DB:db,APP_MODE:"local"})).status).toBe(403));
  it("reports ready only with database schema",async()=>expect(await (await app.request("http://localhost/api/v1/health/ready",{}, {DB:db,APP_MODE:"local"})).json()).toEqual({status:"ready"}));
  it("rejects incomplete schema",async()=>{const r=await app.request("http://localhost/api/v1/health/ready",{}, {DB:mockDb(28),APP_MODE:"local"});expect(r.status).toBe(503);expect(await r.json()).toEqual({status:"unavailable",code:"MIGRATIONS_REQUIRED"})});
  it("returns JSON 404 for unknown API route",async()=>expect((await app.request("http://localhost/api/v1/missing",{}, {DB:db,APP_MODE:"local"})).status).toBe(404));
});
