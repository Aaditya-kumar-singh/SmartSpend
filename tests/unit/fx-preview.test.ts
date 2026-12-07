import {describe,it,expect} from "vitest";
import {parseRates,fxPreview,fxCsv} from "../../shared/fx-preview";
const row=(id:string,netExpense:string,income="0.00",date="2026-01-01")=>({id,currency:"USD",transaction_date:date,netExpense,income});
describe("historical FX preview",()=>{
 it("uses exact decimal rates and half-even signed rounding",()=>{
  const r=fxPreview([row("a","1.00"),row("b","3.00"),row("c","-3.00","2.00")],"USD","JPY",parseRates("2026-01-01,1.5"));
  expect(r.totals).toEqual({expense:"2",income:"3"});
  expect(fxCsv(r,"USD","JPY","=provider",1,"currency=USD")).toContain("'=provider");
 });
 it("refuses partial totals without exact dates",()=>{
  const r=fxPreview([row("a","1.00"),row("b","2.00","0.00","2026-01-02")],"USD","INR",parseRates("2026-01-01,82.1234"));
  expect(r.totals).toBeNull();expect(r.missing).toEqual(["2026-01-02"]);
 });
 it.each(["2026-02-30,1","2026-01-01,0","2026-01-01,-1","2026-01-01,1e2","2026-01-01,1\n2026-01-01,2"])("rejects invalid or duplicate input %s",text=>expect(()=>parseRates(text)).toThrow());
 it("ignores economically neutral rows and rejects mixed/duplicate rows",()=>{
  expect(fxPreview([row("a","0.00")],"USD","INR",new Map()).totals).toEqual({expense:"0.00",income:"0.00"});
  expect(()=>fxPreview([row("a","1.00"),row("a","1.00")],"USD","INR",new Map())).toThrow();
  expect(()=>fxPreview([row("a","1.00")],"EUR","INR",new Map())).toThrow();
 });
});
