import {describe,it,expect} from "vitest";
import {ocrWordsToRows,type OcrWord} from "../../src/parsers/ocr-layout";
import {validSourceLocator} from "../../shared/ingestion";
const word=(text:string,x:number,y:number,w=30,confidence=99):OcrWord=>({text,confidence,bbox:{x0:x,y0:y,x1:x+w,y1:y+15}});
describe("OCR layout evidence (synthetic engine output, not actual recognition)",()=>{
 it("orders words into source rows and preserves distinct columns",()=>{
  const rows=ocrWordsToRows([word("100.00",400,150),word("2026-11-01",20,150,70),word("UPI",150,152),word("Shop",185,151),word("Date",20,100),word("Description",150,100,80),word("Amount",400,100)],1,2,1000);
  expect(rows.map(r=>r.cells)).toEqual([["Date","Description","Amount"],["2026-11-01","UPI Shop","100.00"]]);
  expect(rows[1]?.positions).toEqual([10,75,200]);expect(rows[1]?.locator).toMatchObject({kind:"pdf",page:1,row:2,bbox:[10,416.5,215,425]});
  expect(rows.every(r=>validSourceLocator(r,"pdf",1000))).toBe(true);
 });
 it("preserves uncertain digits verbatim and marks low confidence",()=>{
  const rows=ocrWordsToRows([word("1O0.00",100,50,50,82.99)],2,2,200);
  expect(rows[0]?.cells).toEqual(["1O0.00"]);expect(rows[0]?.issues).toContain("OCR low confidence: compare every field with original");expect(rows[0]?.issues[0]).toBe("OCR source: minimum word confidence 82.9%");
 });
 it("marks overlapping geometry instead of guessing a column",()=>expect(ocrWordsToRows([word("abc",10,50,40),word("def",30,50,40)],1,2,200)[0]?.issues).toContain("OCR overlapping words: column geometry needs review"));
 it("rejects invalid word coordinates and confidence",()=>{
  expect(()=>ocrWordsToRows([word("x",-1,10)],1,2,200)).toThrow();expect(()=>ocrWordsToRows([word("x",20,10,30,101)],1,2,200)).toThrow();expect(()=>ocrWordsToRows([],1,0,200)).toThrow();
 });
 it("does not invent rows when no words are recognized",()=>expect(ocrWordsToRows([],1,2,200)).toEqual([]));
});
