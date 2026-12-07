import { describe,it,expect } from "vitest";
import { parseCsv,parseExcel,guardXlsx } from "../../src/parsers/tabular";
import { groupPdfPage } from "../../src/parsers/pdf-layout";
import { suggestMapping } from "../../shared/mapping";
import * as XLSX from "xlsx";
const buf=(s:string)=>new TextEncoder().encode(s).buffer as ArrayBuffer;
describe("statement extraction",()=>{
 it("preserves quoted multiline descriptions, raw amounts and records",()=>{
  const rows=parseCsv(buf('Date;Description;Withdrawal;Deposit\r\n15/11/2026;"UPI\r\nSWIGGY";"1,200.05";\r\n'));
  expect(rows[1]?.cells).toEqual(["15/11/2026","UPI\r\nSWIGGY","1,200.05",""]);
  expect(rows[1]?.locator).toMatchObject({kind:"csv",record:2});
 });
 it("handles BOM and tabs",()=>expect(parseCsv(buf('\uFEFFDate\tDescription\tAmount\n2026-11-15\tSalary\t5000'))[1]?.cells).toEqual(["2026-11-15","Salary","5000"]));
 it.each(["xls","xlsx"] as const)("extracts %s with real source sheet and row",format=>{
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([["Txn Date","Particulars","Amount","Dr/Cr"],["2026-11-15","Synthetic","840.05","DR"]]),"Statement");
  const bytes=XLSX.write(book,{bookType:format,type:"array"}) as ArrayBuffer;
  const rows=parseExcel(bytes,format);expect(rows[1]?.locator).toEqual({kind:"excel",sheet:"Statement",row:2});expect(rows[1]?.cells[2]).toBe("840.05");
 });
 it("rejects non-ZIP XLSX",()=>expect(()=>guardXlsx(buf("not a workbook"))).toThrow());
 it("groups PDF coordinates and preserves column positions",()=>{
  const item=(str:string,x:number,y:number)=>({str,transform:[1,0,0,1,x,y],width:20,height:10});
  const rows=groupPdfPage([item("Date",30,700),item("Narration",150,700),item("Amount",350,700),item("2026-11-15",30,680),item("SWIGGY",150,680),item("-840",350,680)],1);
  expect(rows[1]?.cells).toEqual(["2026-11-15","SWIGGY","-840"]);expect(rows[1]?.locator).toMatchObject({kind:"pdf",page:1,row:2});expect(rows[1]?.positions).toEqual([30,150,350]);
 });
 it.each([["Date","Description","Withdrawal","Deposit"],["Transaction Date","Narration","Debit Amount","Credit Amount"],["Txn Date","Particulars","Amount","Dr/Cr"],["Booking Day","Details","Signed Value"]])("maps isolated header aliases %s",(...headers)=>expect(suggestMapping(headers)).not.toBeNull());
 it("does not silently choose duplicate date aliases",()=>expect(suggestMapping(["Date","Txn Date","Description","Amount"])).toBeNull());
});
