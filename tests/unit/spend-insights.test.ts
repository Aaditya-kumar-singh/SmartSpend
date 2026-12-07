import {describe,it,expect} from "vitest";
import {spendInsights,monthlySpendCsv,type InsightRow} from "../../shared/spend-insights";
const row=(id:string,date:string,amount="100.00",extra:Partial<InsightRow>={}):InsightRow=>({id,transaction_date:date,amount:"-"+amount,gross:amount,currency:"INR",type:"purchase",merchants:"Example merchant",account_id:"a",account_name:"Card",...extra});
describe("read-only spending insights",()=>{
 it("detects monthly and weekly patterns including month-end",()=>{
  const monthly=[row("1","2026-01-31"),row("2","2026-02-28"),row("3","2026-03-31","110.00")];
  const weekly=["2026-01-01","2026-01-08","2026-01-15"].map((d,i)=>row("w"+i,d,"40.00",{account_id:"b"}));
  expect(spendInsights([...weekly,...monthly],"INR").recurring.map(x=>x.cadence)).toEqual(["Monthly","Weekly"]);
 });
 it("excludes unknown merchants, neutral legs, inconsistent amounts, separate accounts and duplicate dates",()=>{
  const rows=[row("1","2026-01-01"),row("2","2026-02-01"),row("3","2026-03-01","100.00",{type:"card_payment"}),row("4","2026-03-01","100.00",{account_id:"b"}),row("5","2026-03-01","100.00",{merchants:"Unknown merchant"}),row("6","2026-03-01","400.00")];
  expect(spendInsights(rows,"INR")).toEqual({recurring:[],unusual:[]});
 });
 it("flags large purchases against prior distinct dates only",()=>{
  const rows=[row("1","2026-01-01","100.00"),row("2","2026-01-02","120.00"),row("3","2026-01-03","80.00"),row("4","2026-01-04","200.00"),row("5","2026-01-04","190.00")];
  expect(spendInsights(rows,"INR").unusual).toEqual([{id:"4",merchant:"Example merchant",account:"Card",date:"2026-01-04",amount:"200.00",baseline:"100.00",priorCount:3}]);
 });
 it("does not mix currencies or repeated records",()=>{
  const r=row("1","2026-01-01");
  expect(()=>spendInsights([r,r],"INR")).toThrow();
  expect(()=>spendInsights([r],"USD")).toThrow();
 });
 it("exports exact monthly amounts, scope and truncation without fabricated empty data",()=>{
  const m={label:"2026-01",count:1,gross:"10.00",refunds:"20.00",reversals:"0.00",netExpense:"-10.00",income:"0.00",surplus:"10.00",merchantIncome:"0.00",merchantFees:"0.00",cashOutflow:"0.00"};
  const csv=monthlySpendCsv([m],"INR",4,"=unsafe",true);
  expect(csv).toContain('"-10.00"');expect(csv).toContain("'=unsafe");expect(csv).toContain("Latest 120");
  expect(monthlySpendCsv([],"USD",1,"",false)).toContain("No approved transactions");
 });
});
