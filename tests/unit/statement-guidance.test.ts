import {describe,it,expect} from "vitest";
import {suggestStatementSettings,suggestEconomicType,reversalHint} from "../../src/statement-guidance";
import type {RawRow} from "../../shared/ingestion";
import type {MappingConfig,VersionedAccount} from "../../shared/normalization";
const account:VersionedAccount={id:"00000000-0000-4000-8000-000000000001",name:"Demo",institution:"Synthetic",type:"bank",currency:"INR",masked_identifier:null,owner_confirmed:1,revision:1,archived:0};
const cfg:MappingConfig={accountId:account.id,headerId:"00000000-0000-4000-8000-000000000002",date:0,description:1,mode:"split",debit:2,credit:3,balance:4,reference:5,dateOrder:"ISO",grouping:"none",order:"oldest-first",signedConvention:"outflow-negative"};
const row=(cells:string[],record:number):RawRow=>({cells,locator:{kind:"csv",record,offset:record*100,end:record*100+99},issues:[]});
const header=row(["Date","Description","Debit","Credit","Balance","Reference"],3);
const first=row(["2026-11-01","Salary credit","0.00","45000.00","55000.00","D1"],4),second=row(["2026-11-02","Rent payment","12000.00","0.00","43000.00","D2"],5);
describe("statement guidance",()=>{
 it("suggests labeled summary balances and chronological source order",()=>{
 const rows=[row(["Opening balance","Total debit","Total credit","Closing balance"],1),row(["10000.00","12000.00","45000.00","43000.00"],2),header,first,second];
 expect(suggestStatementSettings(rows,header,cfg,account)).toMatchObject({opening:"10000.00",closing:"43000.00",order:"oldest-first",sampleCount:2});
 });
 it("recognizes descending dates without changing amounts",()=>expect(suggestStatementSettings([header,{...second,locator:first.locator},{...first,locator:second.locator}],header,cfg,account).order).toBe("newest-first"));
 it("never derives reported opening/closing balances from amounts or ambiguous labels",()=>{
 expect(suggestStatementSettings([header,first,second],header,cfg,account).opening).toBeUndefined();
 expect(suggestStatementSettings([row(["Opening balance 10000.00"],1),row(["Opening balance 9000.00","Closing balance 43000.00"],2),header,first,second],header,cfg,account).opening).toBeUndefined();
 });
 it("leaves equal-date or mixed-order samples undecided",()=>{
 expect(suggestStatementSettings([header,first,{...second,cells:[first.cells[0]!,...second.cells.slice(1)]}],header,cfg,account).order).toBeUndefined();
 });
 it("warns when observed asset balance movements conflict with a selected card account",()=>expect(suggestStatementSettings([header,first,second],header,cfg,{...account,type:"card"}).accountHint).toContain("bank asset"));
 it("suggests income, purchase and refund with sign checks",()=>{
 expect(suggestEconomicType("Salary credit","45000.00")?.type).toBe("income");
 expect(suggestEconomicType("UPI grocery store","-1850.50")?.type).toBe("purchase");
 expect(suggestEconomicType("Shopping refund","499.00")?.type).toBe("purchase_refund");
 expect(suggestEconomicType("Salary credit","-45000.00")).toBeNull();
 });
 it("leaves ambiguous credits, transfers, zero and reversals for manual judgment",()=>{
 for(const [d,a] of [["UPI credit","100"],["Own savings transfer","-5000"],["Purchase reversal","499"],["Shopping","0"]])expect(suggestEconomicType(d!,a!)).toBeNull();
 expect(reversalHint("Shopping refund")).toBe(false);expect(reversalHint("Failed purchase reversal")).toBe(true);
 });
});
