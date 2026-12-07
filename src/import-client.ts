import {apiFetch} from "./auth-client";
import { CHUNK_SIZE, MAX_FILE, sha256, type RawRow } from "../shared/ingestion";
import { extractFile,fileFormat } from "./parsers";
export type DocumentInfo={id:string;filename:string;mime:string;byte_size:number;sha256:string|null;status:string;revision:number};
type Manifest={document:DocumentInfo;chunks:{ordinal:number;size:number;sha256:string}[];chunkSize:number};
export type Preview={document:DocumentInfo;rows:(RawRow&{id:string;disposition:string})[];next:number|null};
async function request<T>(path:string,signal?:AbortSignal,method="GET",body?:BodyInit):Promise<T>{
 const response=await apiFetch("/api/v1"+path,{method,signal,headers:method==="GET"?{}:{"X-SmartSpend-Request":"1","Content-Type":typeof body==="string"?"application/json":"application/octet-stream"},body,cache:"no-store"});
 if(!response.ok){const error=await response.json().catch(()=>({}));throw new Error((error as {code?:string}).code==="RAW_STORAGE_LIMIT"?"Extracted evidence limit reached. Discard unneeded uncommitted imports.":(error as {code?:string}).code||"Request failed ("+response.status+")")}
 return response.json() as Promise<T>;
}
export type StorageUsage={usage:{source_bytes:number;raw_rows:number;raw_bytes:number;canonical_rows:number};limits:{source_bytes:number;raw_rows:number;raw_bytes:number;canonical_rows:number}};
export function storageUsage(signal?:AbortSignal){return request<StorageUsage>("/documents/usage",signal)}
export function listDocuments(signal?:AbortSignal,cursor:string|null=null){return request<{documents:DocumentInfo[];next:string|null}>("/documents"+(cursor?"?cursor="+encodeURIComponent(cursor):""),signal)}
export function preview(id:string,offset=0,signal?:AbortSignal){return request<Preview>("/documents/"+encodeURIComponent(id)+"/preview?offset="+offset,signal)}
const root=(id:string)=>"/documents/"+encodeURIComponent(id);
export function discardDocument(doc:DocumentInfo,signal?:AbortSignal){return request<{id:string;discarded:true;replayed?:true}>(root(doc.id),signal,"DELETE",JSON.stringify({revision:doc.revision}))}
async function stage(doc:DocumentInfo,file:File,progress:(message:string)=>void,signal:AbortSignal){
 if(["needs_mapping","preview_ready","partially_committed","committed"].includes(doc.status))return doc;
 progress("Extracting source records");
 const rows=await extractFile(file,progress,signal);
 let batch:RawRow[]=[];let staged=0;
 const send=async()=>{
  if(!batch.length)return;
  await request(root(doc.id)+"/staging",signal,"POST",JSON.stringify(batch));staged+=batch.length;progress("Saving source rows "+staged+" of "+rows.length);batch=[];
 };
 for(const row of rows){
  if(new TextEncoder().encode(JSON.stringify([row])).length>65536)throw new Error("Source row exceeds staging size limit");
  if(batch.length===10||new TextEncoder().encode(JSON.stringify([...batch,row])).length>65536)await send();
  batch.push(row);
 }
 await send();
 await request(root(doc.id)+"/staging/complete",signal,"POST",JSON.stringify({count:rows.length}));
 return (await request<{document:DocumentInfo}>(root(doc.id),signal)).document;
}
export async function importFile(file:File,progress:(message:string)=>void,signal:AbortSignal){
 if(file.size<1||file.size>MAX_FILE)throw new Error("File must be between 1 byte and 5 MiB");
 const format=fileFormat(file.name);progress("Calculating source digest");
 const digest=await sha256(await file.arrayBuffer());
 const init=await request<{document:DocumentInfo;resumed:boolean}>("/documents",signal,"POST",JSON.stringify({filename:file.name,size:file.size,format,sha256:digest}));
 let doc=init.document;
 if(!doc.sha256){
  const manifest=await request<Manifest>(root(doc.id)+"/chunks",signal);
  const present=new Map(manifest.chunks.map(c=>[c.ordinal,c]));
  const total=Math.ceil(file.size/CHUNK_SIZE);
  for(let i=0;i<total;i++){
   const bytes=await file.slice(i*CHUNK_SIZE,(i+1)*CHUNK_SIZE).arrayBuffer();
   const existing=present.get(i);
   if(existing){if(existing.size!==bytes.byteLength||existing.sha256!==await sha256(bytes))throw new Error("Stored chunk conflicts with source");}
   else await request(root(doc.id)+"/chunks/"+i,signal,"PUT",bytes);
   progress("Uploading original "+(i+1)+" of "+total+" chunks");
  }
  progress("Verifying original file");
  doc=(await request<{document:DocumentInfo}>(root(doc.id)+"/finalize",signal,"POST")).document;
 }
 return stage(doc,file,progress,signal);
}
export async function downloadOriginal(doc:DocumentInfo,signal?:AbortSignal):Promise<File>{
 if(!doc.sha256)throw new Error("Reselect the original file to resume an incomplete upload");
 const manifest=await request<Manifest>(root(doc.id)+"/chunks",signal),data=new Uint8Array(doc.byte_size);
 let offset=0;
 for(let i=0;i<Math.ceil(doc.byte_size/CHUNK_SIZE);i++){
  const part=manifest.chunks[i];if(!part||part.ordinal!==i)throw new Error("Incomplete source manifest");
  const response=await apiFetch("/api/v1"+root(doc.id)+"/chunks/"+i,{signal,cache:"no-store"});
  if(!response.ok)throw new Error("Source download failed");
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==part.size||await sha256(bytes)!==part.sha256)throw new Error("Source chunk digest mismatch");
  data.set(new Uint8Array(bytes),offset);offset+=bytes.byteLength;
 }
 if(offset!==doc.byte_size||await sha256(data.buffer)!==doc.sha256)throw new Error("Original file digest mismatch");
 return new File([data],doc.filename,{type:doc.mime});
}
export async function resumeDocument(doc:DocumentInfo,progress:(message:string)=>void,signal:AbortSignal){
 progress("Retrieving verified original");return stage(doc,await downloadOriginal(doc,signal),progress,signal);
}
