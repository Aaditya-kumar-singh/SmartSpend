import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { groupPdfPage } from "./pdf-layout";
import { MAX_ROWS, type RawRow } from "../../shared/ingestion";
GlobalWorkerOptions.workerSrc=workerUrl;
export async function parsePdf(buffer:ArrayBuffer,progress:(message:string)=>void,signal?:AbortSignal):Promise<RawRow[]>{
 const task=getDocument({data:new Uint8Array(buffer),disableFontFace:true,useSystemFonts:false});
 let timedOut=false;
 const abort=()=>{void task.destroy().catch(()=>{})};signal?.addEventListener("abort",abort,{once:true});
 const timer=setTimeout(()=>{timedOut=true;abort()},60000);
 if(signal?.aborted)abort();
 try{
  const doc=await task.promise;
  if(doc.numPages>300)throw new Error("PDF page limit exceeded");
  const rows:RawRow[]=[];const empty:number[]=[];
  for(let page=1;page<=doc.numPages;page++){
   if(signal?.aborted)throw new DOMException("Cancelled","AbortError");
   progress("Reading PDF page "+page+" of "+doc.numPages);
   const p=await doc.getPage(page);const content=await p.getTextContent();
   const extracted=groupPdfPage(content.items.filter(i=>"str" in i),page);
   if(!extracted.length)empty.push(page);
   rows.push(...extracted);p.cleanup();
   if(rows.length>MAX_ROWS)throw new Error("PDF row limit exceeded");
  }
  if(empty.length)throw new Error("No extractable text on PDF pages "+empty.slice(0,15).join(", ")+". Scanned or blank pages require review; OCR is not implemented.");
  if(!rows.length)throw new Error("No PDF records found");
  return rows;
 }catch(e){if(timedOut)throw new Error("PDF extraction exceeded time limit");if(signal?.aborted)throw new DOMException("Cancelled","AbortError");throw e}
 finally{clearTimeout(timer);signal?.removeEventListener("abort",abort);await task.destroy().catch(()=>{})}
}
