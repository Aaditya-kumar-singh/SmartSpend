import {describe,it,expect,vi} from "vitest";
import {historicalRates} from "../../shared/historical-rates";
import {consolidate,consolidatedCsv} from "../../shared/consolidated-fx";
import {manualEntryCsv} from "../../shared/manual-entry";
import {budgetValue,budgetProgress,goalValue,goalProgress,parsePlan,monthRange} from "../../shared/planning";
import Papa from "papaparse";
const ref="00000000-0000-4000-8000-000000000001";
const row=(id:string,currency:string,netExpense:string,income:string,date="2025-01-02")=>({id,currency,transaction_date:date,netExpense,income});
describe("historical reference rates",()=>{
 it("requests only date range and pair without credentials; filters returned dates",async()=>{
  const mock=vi.fn(async()=>new Response(JSON.stringify([{base:"USD",quote:"INR",date:"2025-01-02",rate:85.73},{base:"USD",quote:"INR",date:"2025-01-03",rate:85.81}])));
  const r=await historicalRates("USD","INR",["2025-01-02"],undefined,mock as typeof fetch);
  expect([...r]).toEqual([["2025-01-02","85.73"]]);const [url,opts]=mock.mock.calls[0]! as unknown as [URL,RequestInit];expect(url.searchParams.get("base")).toBe("USD");expect(url.searchParams.get("quotes")).toBe("INR");expect(opts.credentials).toBe("omit");expect(opts.referrerPolicy).toBe("no-referrer");
 });
 it("does not fetch for same-currency, no dates, or invent missing rates",async()=>{
  const mock=vi.fn(async()=>new Response("[]"));
  expect([...await historicalRates("INR","INR",["2025-01-02"],undefined,mock as typeof fetch)]).toEqual([["2025-01-02","1"]]);
  expect((await historicalRates("USD","INR",[],undefined,mock as typeof fetch)).size).toBe(0);expect(mock).not.toHaveBeenCalled();
  expect((await historicalRates("USD","INR",["2025-01-02"],undefined,mock as typeof fetch)).size).toBe(0);
 });
 it("rejects a wrong provider currency or invalid date",async()=>{
  const mock=vi.fn(async()=>new Response(JSON.stringify([{base:"EUR",quote:"INR",date:"2025-01-02",rate:85.73}])));
  await expect(historicalRates("USD","INR",["2025-01-02"],undefined,mock as typeof fetch)).rejects.toThrow();
  await expect(historicalRates("USD","INR",["2025-02-31"],undefined,mock as typeof fetch)).rejects.toThrow();
 });
});
describe("consolidated reports",()=>{
 it("combines identity rows with independently converted rows and refunds exactly",()=>{
  const r=consolidate([{currency:"INR",rows:[row("a","INR","120.00","1000.00")],rates:new Map()},{currency:"USD",rows:[row("b","USD","10.00","0.00"),row("c","USD","-2.00","5.00")],rates:new Map([["2025-01-02","85.73"]])}],"INR");
  expect(r.totals).toEqual({expense:"805.84",income:"1428.65",surplus:"622.81"});expect(r.details).toHaveLength(2);expect(consolidatedCsv(r,"INR","Reference",3,"")).toContain("Identity (no conversion)");
 });
 it("suppresses incomplete conversions and rejects duplicate identities",()=>{
  const p={currency:"USD",rows:[row("a","USD","1.00","0.00")],rates:new Map<string,string>()};
  expect(consolidate([p],"INR").totals).toBeNull();
  expect(()=>consolidate([p,p],"INR")).toThrow();
  expect(()=>consolidate([p,{currency:"INR",rows:[row("a","INR","1.00","0.00")],rates:new Map()}],"INR")).toThrow();
 });
});
describe("manual entry",()=>{
 const base={date:"2025-01-02",description:'Coffee, "sample"',amount:"12.34",direction:"expense" as const,currency:"INR",reference:ref};
 it("uses actual signed amount, explicit provenance, currency and stable reference",()=>{
  const csv=manualEntryCsv(base),parsed=Papa.parse<string[]>(csv).data;expect(parsed[1]).toEqual(["2025-01-02",base.description,"-12.34",ref,"User-entered (not a bank statement)","INR"]);expect(manualEntryCsv(base)).toBe(csv);
  expect(Papa.parse<string[]>(manualEntryCsv({...base,direction:"income"})).data[1]![2]).toBe("12.34");
 });
 it("rejects invalid amount, excess precision, invalid date and formulas",()=>{for(const patch of [{amount:"0"},{amount:"12.345"},{date:"2025-02-30"},{description:"=1+1"}])expect(()=>manualEntryCsv({...base,...patch})).toThrow()});
});
describe("planning",()=>{
 it("uses full calendar month and exact budget comparison",()=>{const b=budgetValue("2024-02","INR","1000");expect(monthRange(b.month)).toEqual({from:"2024-02-01",to:"2024-02-29"});expect(budgetProgress(b,"1250.50")).toEqual({spent:"1250.50",remaining:"-250.50",percent:125.05,over:true})});
 it("supports self-reported goal progress and completion",()=>{const g=goalValue({id:ref,name:" Emergency fund ",currency:"INR",target:"200",saved:"50",due:""});expect(g.name).toBe("Emergency fund");expect(goalProgress(g)).toEqual({remaining:"150.00",percent:25,complete:false});expect(goalProgress({...g,saved:"250.00"}).remaining).toBe("0.00")});
 it("rejects malformed or duplicate saved planning entries",()=>{const b=budgetValue("2025-01","INR","10");expect(()=>parsePlan({budgets:[b,b],goals:[]})).toThrow();expect(()=>budgetValue("2025-13","INR","1")).toThrow();expect(()=>goalValue({id:ref,name:"x",currency:"INR",target:"1",saved:"-1",due:""})).toThrow()});
});
