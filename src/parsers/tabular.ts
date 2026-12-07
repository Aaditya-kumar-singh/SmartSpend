import Papa from "papaparse";
import * as XLSX from "xlsx";
import { MAX_ROWS, MAX_FILE, rawRowSchema, type RawRow } from "../../shared/ingestion";
export type Progress=(message:string)=>void;
function validate(row:RawRow):RawRow{return rawRowSchema.parse(row)}
export function parseCsv(buffer:ArrayBuffer):RawRow[]{
 const text=new TextDecoder("utf-8",{fatal:true}).decode(buffer).replace(/^\uFEFF/,"");
 const rows:RawRow[]=[];let start=0,record=0;
 Papa.parse<string[]>(text,{skipEmptyLines:false,delimitersToGuess:[",",";","\t","|"],step(result,parser){
  const end=result.meta.cursor;
  // Ignore the parser's synthetic trailing empty record before enforcing the limit.
  if(end===start&&result.data.every(v=>v===""))return;
  record++;if(record>MAX_ROWS){parser.abort();return}
  rows.push(validate({locator:{kind:"csv",record,offset:start,end},cells:result.data,issues:result.errors.map(e=>e.code+": "+e.message).slice(0,16)}));start=end;
 }});
 if(record>MAX_ROWS)throw new Error("CSV row limit exceeded");
 if(!rows.length)throw new Error("No CSV records found");
 return rows;
}
/** Reject ZIP64, oversized inflated data, suspicious archive counts before SheetJS decompresses. */
export function guardXlsx(buffer:ArrayBuffer){
 const view=new DataView(buffer),n=buffer.byteLength;
 let end=-1;
 for(let i=n-22;i>=Math.max(0,n-65557);i--)if(view.getUint32(i,true)===0x06054b50&&i+22+view.getUint16(i+20,true)===n){end=i;break}
 if(end<0)throw new Error("Invalid XLSX archive");
 const count=view.getUint16(end+10,true),size=view.getUint32(end+12,true),offset=view.getUint32(end+16,true);
 if(view.getUint16(end+4,true)!==0||view.getUint16(end+6,true)!==0||count===65535||count>512||offset+size>end)throw new Error("Unsupported XLSX archive structure");
 let p=offset,total=0;
 for(let i=0;i<count;i++){
  if(p+46>end||view.getUint32(p,true)!==0x02014b50)throw new Error("Invalid XLSX directory");
  const inflated=view.getUint32(p+24,true);total+=inflated;
  if(inflated>16*1024*1024||total>32*1024*1024)throw new Error("XLSX expansion limit exceeded");
  p+=46+view.getUint16(p+28,true)+view.getUint16(p+30,true)+view.getUint16(p+32,true);
 }
 if(p!==offset+size)throw new Error("Invalid XLSX directory size");
}
export function parseExcel(buffer:ArrayBuffer,format:"xls"|"xlsx",progress:Progress=()=>{}):RawRow[]{
 if(buffer.byteLength>MAX_FILE)throw new Error("File too large");
 if(format==="xlsx")guardXlsx(buffer);
 const book=XLSX.read(buffer,{type:"array",cellDates:false,cellNF:true,cellText:true,cellFormula:true});
 const rows:RawRow[]=[];
 if(book.SheetNames.length>30)throw new Error("Too many worksheets");
 for(const sheet of book.SheetNames){
  progress("Reading "+sheet);const ws=book.Sheets[sheet]!;
  if(!ws["!ref"])continue;
  const range=XLSX.utils.decode_range(ws["!ref"]);
  if(range.e.c-range.s.c+1>64||range.e.r-range.s.r+1+rows.length>MAX_ROWS)throw new Error("Worksheet exceeds row or column limit");
  for(let r=range.s.r;r<=range.e.r;r++){
   const cells:string[]=[],issues:string[]=[];
   for(let col=range.s.c;col<=range.e.c;col++){
    const address=XLSX.utils.encode_cell({r,c:col}),cell=ws[address] as XLSX.CellObject|undefined;
    if(!cell){cells.push("");continue}
    if(cell.f&&cell.v==null)issues.push(address+": formula cache missing");
    if(cell.t==="e")issues.push(address+": spreadsheet error");
    if(cell.t==="n"&&typeof cell.v==="number"){
     if(!Number.isFinite(cell.v)||Math.abs(cell.v)>Number.MAX_SAFE_INTEGER)issues.push(address+": unsafe numeric value");
     if(cell.z&&XLSX.SSF.is_date(cell.z))issues.push(address+": date serial "+String(cell.v)+"; epoch "+(book.Workbook?.WBProps?.date1904?"1904":"1900"));
    }
    cells.push(cell.v==null?"":String(cell.v));
   }
   if(range.s.c>0)issues.push("First source column: "+XLSX.utils.encode_col(range.s.c));
   if(issues.length>16)throw new Error("Too many issues in one row");
   rows.push(validate({locator:{kind:"excel",sheet,row:r+1},cells,issues}));
  }
 }
 if(!rows.length)throw new Error("No worksheet records found");
 return rows;
}
