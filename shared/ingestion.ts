import { z } from "zod";
export const CHUNK_SIZE=131072;
export const MAX_FILE=5242880;
export const MAX_ROWS=10000;
export const MAX_RAW_ROWS=50000;
export const MAX_RAW_BYTES=104857600;
export const HASH=z.string().regex(/^[a-f0-9]{64}$/);
export const formats=["csv","xls","xlsx","pdf"] as const;
export type Format=typeof formats[number];
export const sourceInit=z.object({filename:z.string().min(1).max(255).regex(/^[^\\/\x00-\x1f\x7f]+$/),size:z.number().int().min(1).max(MAX_FILE),sha256:HASH,format:z.enum(formats)}).strict();
export const locatorSchema=z.discriminatedUnion("kind",[
 z.object({kind:z.literal("csv"),record:z.number().int().positive(),offset:z.number().int().nonnegative(),end:z.number().int().nonnegative()}),
 z.object({kind:z.literal("excel"),sheet:z.string().min(1).max(128),row:z.number().int().positive()}),
 z.object({kind:z.literal("pdf"),page:z.number().int().min(1).max(300),row:z.number().int().positive(),bbox:z.tuple([z.number().finite(),z.number().finite(),z.number().finite(),z.number().finite()])})
]);
export const rawRowSchema=z.object({locator:locatorSchema,cells:z.array(z.string().max(4096)).max(64),positions:z.array(z.number().finite()).max(64).optional(),issues:z.array(z.string().max(256)).max(16)}).strict();
export type RawRow=z.infer<typeof rawRowSchema>;
// CSV locators count decoded UTF-16 code units after BOM removal, not bytes.
// File byte length is a conservative upper bound, not proof of exact extraction.
export function validSourceLocator(row:RawRow,format:Format,byteSize:number):boolean{
 const p=row.locator;
 if(p.kind==="csv")return format==="csv"&&p.record<=MAX_ROWS&&p.offset<p.end&&p.end<=byteSize&&!row.positions;
 if(p.kind==="excel")return (format==="xls"||format==="xlsx")&&p.row<=(format==="xls"?65536:1048576)&&!row.positions;
 if(format!=="pdf"||p.row>MAX_ROWS)return false;
 const [x0,y0,x1,y1]=p.bbox;
 return x1>=x0&&y1>=y0&&p.bbox.every(v=>Math.abs(v)<=10000000)&&(!row.positions||(row.positions.length===row.cells.length&&row.positions.every((v,i)=>v>=x0&&v<=x1&&(i===0||v>=row.positions![i-1]!))));
}
export function locatorKey(row:RawRow):string {
 const p=row.locator;
 return p.kind==="csv"?"csv:"+p.record:p.kind==="excel"?"excel:"+JSON.stringify([p.sheet,p.row]):"pdf:"+p.page+":"+p.row;
}
export async function sha256(bytes:ArrayBuffer):Promise<string>{
 return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
}
export const mimeByFormat={csv:"text/csv",xls:"application/vnd.ms-excel",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",pdf:"application/pdf"} as const;
export function matchesSignature(format:Format, bytes:Uint8Array):boolean {
 if(format==="pdf")return new TextDecoder().decode(bytes.slice(0,5))==="%PDF-";
 if(format==="xlsx")return bytes[0]===80&&bytes[1]===75&&bytes[2]===3&&bytes[3]===4;
 if(format==="xls")return [0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1].every((v,i)=>bytes[i]===v);
 return !bytes.includes(0)&&!([0x50,0x25,0xd0].includes(bytes[0]??0)&& (new TextDecoder().decode(bytes.slice(0,5))==="%PDF-" || bytes[1]===75 || bytes[1]===0xcf));
}
