import type {OcrWord} from "./ocr-layout";
export function createOcrEngine(progress:(message:string)=>void,signal:AbortSignal){
 if(signal.aborted)throw new DOMException("Cancelled","AbortError");
 const worker=new Worker("/ocr-v7/recognize.js");
 let closed=false,active=false,fail:((e:Error)=>void)|undefined;
 const close=()=>{if(closed)return;closed=true;worker.terminate();signal.removeEventListener("abort",abort);fail?.(new Error("OCR worker stopped"))};
 const abort=()=>{fail?.(new DOMException("Cancelled","AbortError"));close()};
 signal.addEventListener("abort",abort,{once:true});
 async function recognize(canvas:HTMLCanvasElement,requestSignal:AbortSignal):Promise<readonly OcrWord[]>{
  if(closed||signal.aborted||requestSignal.aborted)throw new DOMException("Cancelled","AbortError");
  if(active)throw Error("OCR already processing a page");active=true;
  try{
   const image=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Cannot render scanned image")),"image/png"));
   if(closed||requestSignal.aborted)throw new DOMException("Cancelled","AbortError");
   return await new Promise<readonly OcrWord[]>((resolve,reject)=>{
    const cleanup=()=>{clearTimeout(timer);requestSignal.removeEventListener("abort",cancel);worker.onmessage=null;worker.onerror=null;fail=undefined};
    const failed=(e:Error)=>{cleanup();reject(e);close()};
    const cancel=()=>failed(new DOMException("Cancelled","AbortError"));
    const timer=setTimeout(()=>failed(Error("OCR page exceeded 45 seconds; original retained for retry")),45000);
    fail=failed;requestSignal.addEventListener("abort",cancel,{once:true});
    worker.onerror=()=>failed(Error("Local OCR engine unavailable; retry after refreshing"));
    worker.onmessage=({data})=>{
     if(data.kind==="progress"){progress("Reading scanned text — "+String(data.status)+" "+Math.round(Number(data.progress||0)*100)+"%");return}
     if(data.kind==="result"&&Array.isArray(data.words)){cleanup();resolve(data.words);return}
     failed(Error("Local OCR recognition failed; original retained"));
    };
    if(requestSignal.aborted){cancel();return}
    worker.postMessage({image});
   });
  }finally{active=false}
 }
 return {recognize,close};
}
