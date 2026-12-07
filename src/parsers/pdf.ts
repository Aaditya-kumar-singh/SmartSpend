import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { groupPdfPage } from "./pdf-layout";
import { MAX_ROWS, type RawRow } from "../../shared/ingestion";
import type {createOcrEngine} from "./ocr-engine";
GlobalWorkerOptions.workerSrc=workerUrl;
export async function parsePdf(buffer:ArrayBuffer,progress:(message:string)=>void,signal?:AbortSignal):Promise<RawRow[]>{
 const task=getDocument({data:new Uint8Array(buffer),disableFontFace:true,useSystemFonts:false});
 const controller=new AbortController();let timedOut=false,ocr:ReturnType<typeof createOcrEngine>|undefined;
 const abort=()=>{controller.abort();ocr?.close();void task.destroy().catch(()=>{})};
 signal?.addEventListener("abort",abort,{once:true});
 const started=Date.now(),expire=()=>{timedOut=true;abort()};let timer=setTimeout(expire,60000);
 if(signal?.aborted)abort();
 try{
  const doc=await task.promise;
  if(doc.numPages>300)throw new Error("PDF page limit exceeded");
  const rows:RawRow[]=[];let scanned=0;
  for(let page=1;page<=doc.numPages;page++){
   if(controller.signal.aborted)throw new DOMException("Cancelled","AbortError");
   progress("Reading PDF page "+page+" of "+doc.numPages);
   const p=await doc.getPage(page);
   try{
    const content=await p.getTextContent();
    let extracted=groupPdfPage(content.items.filter(i=>"str" in i),page);
    if(!extracted.length){
     const {readScannedPage,MAX_OCR_PAGES}=await import("./ocr-page");
     if(++scanned>MAX_OCR_PAGES)throw Error("Scanned PDF exceeds "+MAX_OCR_PAGES+" OCR pages per import");
     if(!ocr){
      clearTimeout(timer);timer=setTimeout(expire,Math.max(1,180000-(Date.now()-started)));
      const {createOcrEngine}=await import("./ocr-engine");ocr=createOcrEngine(progress,controller.signal);
     }
     progress("Recognizing scanned PDF page "+page+" locally");
     extracted=await readScannedPage(p,page,ocr.recognize,controller.signal);
    }
    rows.push(...extracted);
    if(rows.length>MAX_ROWS)throw new Error("PDF row limit exceeded");
   }finally{p.cleanup()}
  }
  if(!rows.length)throw new Error("No PDF records found");
  return rows;
 }catch(e){if(timedOut)throw new Error("PDF extraction exceeded time limit");if(signal?.aborted)throw new DOMException("Cancelled","AbortError");throw e}
 finally{clearTimeout(timer);signal?.removeEventListener("abort",abort);ocr?.close();await task.destroy().catch(()=>{})}
}
