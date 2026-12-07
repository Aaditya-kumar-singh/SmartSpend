import {describe,it,expect} from "vitest";
import {mappingProblems,mappingErrorMessage} from "../../src/mapping-validation";
import type {MappingConfig,VersionedAccount} from "../../shared/normalization";
import type {RawRow} from "../../shared/ingestion";
const account:VersionedAccount={id:"00000000-0000-4000-8000-000000000001",name:"Demo",institution:"Synthetic",currency:"INR",type:"bank",owner_confirmed:1,masked_identifier:null,revision:1,archived:0};
const header:RawRow={locator:{kind:"pdf",page:1,row:8,bbox:[0,0,600,12]},cells:["Date","Description","Debit","Credit","Balance","Reference"],issues:[]};
const config:MappingConfig={accountId:account.id,headerId:"00000000-0000-4000-8000-000000000002",date:0,description:1,mode:"split",debit:2,credit:3,balance:4,reference:5,dateOrder:"ISO",grouping:"none",order:"oldest-first",signedConvention:"outflow-negative"};
describe("mapping preflight",()=>{
 it("allows valid detected and unfamiliar manually mapped headers",()=>{
  expect(mappingProblems(config,header,account)).toEqual([]);
  expect(mappingProblems(config,{...header,cells:["Booked","Memo text","Out","In","Remaining","ID"]},account)).toEqual([]);
 });
 it("blocks metadata, missing account and missing header",()=>{
  expect(mappingProblems(config,{...header,cells:["Demo current account"]},account)).toContainEqual(expect.stringContaining("metadata"));
  expect(mappingProblems(config,undefined,undefined)).toHaveLength(2);
 });
 it("blocks missing, duplicate, empty and out-of-range columns",()=>{
  for(const c of [{...config,debit:undefined},{...config,credit:2},{...config,reference:9},{...config,mode:"direction" as const,amount:2,direction:undefined}])expect(mappingProblems(c,header,account).length).toBeGreaterThan(0);
  expect(mappingProblems(config,{...header,cells:["Date","Description","","Credit","Balance","Reference"]},account).length).toBeGreaterThan(0);
 });
 it("requires paired parseable balances but never invents them",()=>{
  expect(mappingProblems({...config,opening:"10000.00"},header,account)).toContainEqual(expect.stringContaining("both opening"));
  expect(mappingProblems({...config,opening:"10000.00",closing:"bad"},header,account)).toContainEqual(expect.stringContaining("Closing balance"));
  expect(mappingProblems({...config,opening:"10000.00",closing:"30320.50"},header,account)).toEqual([]);
 });
 it("rejects archived accounts and manual currency conflicts",()=>{
  expect(mappingProblems(config,header,{...account,archived:1})).toContainEqual(expect.stringContaining("active"));
  expect(mappingProblems(config,header,account,"USD")).toContainEqual(expect.stringContaining("USD"));
 });
 it("translates server codes into recovery instructions",()=>{
  expect(mappingErrorMessage("INVALID_MAPPING")).toContain("mapping is incomplete");
  expect(mappingErrorMessage("MAPPING_STALE_OR_LOCKED")).toContain("Reopen");
  expect(mappingErrorMessage("INVALID_BALANCES")).toContain("balances");
 });
});
