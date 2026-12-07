import { parseCsv,parseExcel } from "./tabular";
import { matchesSignature,MAX_FILE,type Format } from "../../shared/ingestion";
self.onmessage=(event:MessageEvent<{buffer:ArrayBuffer;format:Format}>)=>{
 try{
  const {buffer,format}=event.data;
  if(buffer.byteLength>MAX_FILE||!matchesSignature(format,new Uint8Array(buffer)))throw new Error("File signature or size invalid");
  const rows=format==="csv"?parseCsv(buffer):format==="xls"||format==="xlsx"?parseExcel(buffer,format,message=>self.postMessage({kind:"progress",message})):(()=>{throw new Error("Unsupported format")})();
  self.postMessage({kind:"result",rows});
 }catch(e){self.postMessage({kind:"error",message:e instanceof Error?e.message:"Extraction failed"})}
};
