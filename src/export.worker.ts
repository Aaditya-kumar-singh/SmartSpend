import * as XLSX from "xlsx";
import {exportCells,exportColumns,exportCsv,type ExportRow} from "../shared/export";
self.onmessage=(e:MessageEvent<{rows:ExportRow[];version:number;format:"csv"|"xlsx";scope:string}>)=>{
 try{
 const {rows,version,format,scope}=e.data;
 if(format==="csv"){const bytes=new TextEncoder().encode(exportCsv(rows,version,scope));self.postMessage({bytes:bytes.buffer},{transfer:[bytes.buffer]});return}
 const sheet=XLSX.utils.aoa_to_sheet([Array.from(exportColumns),...rows.map(r=>exportCells(r,version,scope))]);
 const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,"Transactions");
 XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([["Ledger version",String(version)],["Filters",scope],["Scope","Approved canonical transactions; whole signed amount and scoped financial contributions are distinct."],["Currency","See currency column"],["Sources","First 20 locators; source count is complete"],["Fees","Merchant fees are a subset of gross expenses"]]),"Report scope");
 const bytes=XLSX.write(book,{type:"array",bookType:"xlsx"}) as ArrayBuffer;self.postMessage({bytes},{transfer:[bytes]})
 }catch(e){self.postMessage({error:e instanceof Error?e.message:"Export failed"})}
};
