import type {PDFPageProxy} from "pdfjs-dist";
import {ocrWordsToRows,type OcrWord} from "./ocr-layout";
import type {RawRow} from "../../shared/ingestion";
export type RecognizePage=(canvas:HTMLCanvasElement,signal:AbortSignal)=>Promise<readonly OcrWord[]>;
export const MAX_OCR_PAGES=10;
const MAX_PIXELS=8_000_000,MAX_EDGE=3500;
// Engine-independent rendering and cleanup; recognition is injected only after engine approval.
export async function readScannedPage(page:PDFPageProxy,pageNumber:number,recognize:RecognizePage,signal:AbortSignal):Promise<RawRow[]>{
 if(signal.aborted)throw new DOMException("Cancelled","AbortError");
 if(page.rotate%360!==0||page.view[0]!==0||page.view[1]!==0)throw Error("Rotated or offset scanned page requires manual review");
 const base=page.getViewport({scale:1});
 const scale=Math.min(3,MAX_EDGE/Math.max(base.width,base.height),Math.sqrt(MAX_PIXELS/(base.width*base.height)));
 if(!Number.isFinite(scale)||scale<1)throw Error("Scanned page dimensions exceed OCR limit");
 const viewport=page.getViewport({scale}),canvas=document.createElement("canvas");
 canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
 const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw Error("OCR canvas unavailable");
 const job=page.render({canvas,canvasContext:ctx,viewport});
 const cancel=()=>job.cancel();signal.addEventListener("abort",cancel,{once:true});
 try{
  await job.promise;
  if(signal.aborted)throw new DOMException("Cancelled","AbortError");
  const words=await recognize(canvas,signal);
  if(signal.aborted)throw new DOMException("Cancelled","AbortError");
  const rows=ocrWordsToRows(words,pageNumber,scale,viewport.height);
  if(!rows.length)throw Error("OCR found no readable words on page "+pageNumber);
  return rows;
 }catch(e){if(signal.aborted)throw new DOMException("Cancelled","AbortError");throw e}
 finally{signal.removeEventListener("abort",cancel);canvas.width=0;canvas.height=0}
}
