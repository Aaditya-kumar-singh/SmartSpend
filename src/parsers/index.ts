import { MAX_FILE,matchesSignature,type Format,type RawRow } from "../../shared/ingestion";
import {loadBrowserModule,ModuleUnavailableError,normalizeModuleError} from "../module-recovery";
export function fileFormat(name:string):Format{
 const ext=name.split(".").at(-1)?.toLowerCase();
 if(ext==="csv"||ext==="xls"||ext==="xlsx"||ext==="pdf")return ext;
 throw new Error("Unsupported file format");
}
export async function extractFile(file:File,progress:(message:string)=>void,signal:AbortSignal):Promise<RawRow[]>{
 if(file.size<1||file.size>MAX_FILE)throw new Error("File must be between 1 byte and 5 MiB");
 if(signal.aborted)throw new DOMException("Cancelled","AbortError");
 const format=fileFormat(file.name),buffer=await file.arrayBuffer();
 if(!matchesSignature(format,new Uint8Array(buffer)))throw new Error("File signature does not match extension");
 if(format==="pdf"){
  const {parsePdf}=await loadBrowserModule(()=>import("./pdf"));try{return await parsePdf(buffer,progress,signal)}catch(e){throw normalizeModuleError(e)}
 }
 return new Promise((resolve,reject)=>{
  let worker:Worker;try{worker=new Worker(new URL("./tabular.worker.ts",import.meta.url),{type:"module"})}catch{reject(new ModuleUnavailableError());return}
  const finish=()=>{worker.terminate();clearTimeout(timer);signal.removeEventListener("abort",cancel)};
  const cancel=()=>{finish();reject(new DOMException("Cancelled","AbortError"))};
  const timer=setTimeout(()=>{finish();reject(new Error("Extraction exceeded time limit"))},60000);
  signal.addEventListener("abort",cancel,{once:true});
  if(signal.aborted){cancel();return}
  worker.onmessage=e=>{const data=e.data;if(data.kind==="progress"){progress(data.message);return}finish();if(data.kind==="result")resolve(data.rows);else reject(new Error(data.message))};
  worker.onerror=()=>{finish();reject(new ModuleUnavailableError())};
  worker.postMessage({buffer,format},[buffer]);
 });
}
