import {describe,it,expect} from "vitest";
import {safeCsvText,csvCell} from "../../shared/export";
describe("spreadsheet-safe export",()=>{
 it.each(["=2+2","+cmd","-cmd","@SUM(A1)","  =1","\t=2","\u0001=1","\uFEFF=1","＝1+1","＋1+1","－1+1","＠SUM(1,2)","\u200b=1"])("escapes untrusted %s",s=>expect(safeCsvText(s).startsWith("'")).toBe(true));
 it("preserves trusted exact negative financial values",()=>expect(csvCell("-120.05",true)).toBe('"-120.05"'));
 it("escapes quotes and multiline text",()=>expect(csvCell('A,"B"\nC')).toBe('"A,""B""\nC"'));
 it("never treats malicious text as financial",()=>expect(csvCell("=1+1",true)).toBe('"\'=1+1"'));
});
