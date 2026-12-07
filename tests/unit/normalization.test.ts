import {describe,it,expect} from "vitest";
import {sourceMoney,sourceDate,normalizeRow,balanceStatus,mappingSchema,type MappingConfig} from "../../shared/normalization";
import type {RawRow} from "../../shared/ingestion";
const row=(record:number,cells:string[]):RawRow=>({locator:{kind:"csv",record,offset:0,end:10},cells,issues:[]});
const header=row(1,["Date","Narration","Debit","Credit","Balance"]);
const mapping:MappingConfig={accountId:"aabbccdd-1234-4321-8234-123456789abc",headerId:"aabbccdd-1234-4321-8234-123456789abd",date:0,description:1,mode:"split",debit:2,credit:3,balance:4,dateOrder:"DMY",grouping:"indian",signedConvention:"outflow-negative",order:"oldest-first"};
describe("source normalization",()=>{
 it("parses Indian and western grouping exactly",()=>{expect(sourceMoney("₹1,23,456.78","INR","indian")).toBe(12345678n);expect(sourceMoney("(1,234.50)","USD","western")).toBe(-123450n);expect(sourceMoney("123.45-","INR","none")).toBe(-12345n)});
 it.each(["1,234,567.00","1,2,345","--10","(10)-","USD 10","1.001","1e2"])("rejects invalid INR text %s",s=>expect(()=>sourceMoney(s,"INR","indian")).toThrow());
 it("requires explicit date order and validates calendar",()=>{expect(sourceDate("03/04/2026","DMY")).toBe("2026-04-03");expect(sourceDate("03/04/2026","MDY")).toBe("2026-03-04");expect(()=>sourceDate("03/04/2026","ISO")).toThrow();expect(()=>sourceDate("31/02/2026","DMY")).toThrow()});
 it("handles both Excel date epochs and rejects phantom leap day",()=>{expect(sourceDate("61","EXCEL1900")).toBe("1900-03-01");expect(sourceDate("0","EXCEL1904")).toBe("1904-01-01");expect(()=>sourceDate("60","EXCEL1900")).toThrow()});
 it("separates debit and credit, not economic type",()=>{expect(normalizeRow(row(2,["15/11/2026","UPI","1,200.05","","8,799.95"]),header,mapping,"INR")).toMatchObject({disposition:"candidate",date:"2026-11-15",amount:"-1200.05",balance:"8799.95"});expect(normalizeRow(row(3,["15/11/2026","Credit","","100","8,899.95"]),header,mapping,"INR")).toMatchObject({amount:"100.00"})});
 it("blocks conflicting debit credit, zero, wrong length, bad date",()=>{for(const cells of [["15/11/2026","x","1","2","100"],["15/11/2026","x","0","","100"],["15/11/2026","x"],["31/02/2026","x","1","","100"]])expect(normalizeRow(row(2,cells),header,mapping,"INR").disposition).toBe("invalid")});
 it("retains metadata separately",()=>{expect(normalizeRow(header,header,mapping,"INR").disposition).toBe("metadata");expect(normalizeRow(row(3,header.cells),header,mapping,"INR").reason).toBe("Repeated header");expect(normalizeRow(row(4,["","Total","","",""]),header,mapping,"INR").disposition).toBe("invalid")});
 it("blocks same column used twice",()=>expect(mappingSchema.safeParse({...mapping,debit:0}).success).toBe(false));
 it("reconciles bank vs card liability",()=>{const common={invalid:0,count:2,sum:-200n,opening:1000n,runningMismatch:0,runningMissing:0,runningRequested:false};expect(balanceStatus({...common,closing:800n,card:false}).status).toBe("passed");expect(balanceStatus({...common,closing:1200n,card:true}).status).toBe("passed");expect(balanceStatus({...common,closing:999n,card:false}).status).toBe("mismatch");expect(balanceStatus({...common,closing:800n,card:false,invalid:1}).status).toBe("incomplete")});
 it("does not claim missing balance verified",()=>expect(balanceStatus({invalid:0,count:2,sum:10n,card:false,runningMismatch:0,runningMissing:0,runningRequested:false}).status).toBe("unavailable"));
});
