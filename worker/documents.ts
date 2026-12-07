import type {ScopedEnv} from "./auth";
import { Hono } from "hono";
import { z } from "zod";
import {readCursor,nextCursor} from "./pagination";
import { CHUNK_SIZE, MAX_FILE, MAX_ROWS, MAX_RAW_ROWS, MAX_RAW_BYTES, validSourceLocator, sourceInit, rawRowSchema, locatorKey, sha256, mimeByFormat, matchesSignature, type Format } from "../shared/ingestion";
type Bindings={DB:D1Database;APP_MODE?:string};
type Doc={id:string;filename:string;mime:string;byte_size:number;expected_sha256:string;sha256:string|null;status:string;revision:number};
const router=new Hono<ScopedEnv>();
const docSql="SELECT id,filename,mime,byte_size,expected_sha256,sha256,status,revision FROM documents WHERE workspace_id=? AND id=?";
function getDoc(db:D1Database,W:string,id:string){return db.prepare(docSql).bind(W,id).first<Doc>()}
async function boundedBody(request:Request,max:number):Promise<ArrayBuffer>{
 const length=request.headers.get("content-length");
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>max))throw new Error("BODY_LIMIT");
 const reader=request.body?.getReader(); if(!reader)return new ArrayBuffer(0);
 const data=new Uint8Array(max);let used=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(used+value.byteLength>max){await reader.cancel();throw new Error("BODY_LIMIT")}data.set(value,used);used+=value.byteLength}}finally{reader.releaseLock()}
 return data.buffer.slice(0,used);
}
async function bodyJson(request:Request,max=65536):Promise<unknown>{
 if(!request.headers.get("content-type")?.startsWith("application/json"))throw new Error("JSON_REQUIRED");
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBody(request,max)));
}
router.use("*",async(c,next)=>{
 if(!["GET","HEAD"].includes(c.req.method)){
  const origin=c.req.header("Origin");
  if(c.req.header("X-SmartSpend-Request")!=="1" || (origin&&origin!==new URL(c.req.url).origin))return c.json({code:"INVALID_ORIGIN"},403);
 }
 await next();
});
router.get("/",async c=>{const W=c.get("workspaceId");
 let cursor;try{cursor=readCursor(c.req.query("cursor"))}catch{return c.json({code:"INVALID_CURSOR"},422)}
 const rows=await c.env.DB.prepare("SELECT id,filename,mime,byte_size,sha256,status,revision,created_at FROM documents WHERE workspace_id=?"+(cursor?" AND (created_at,id)<(?,?)":"")+" ORDER BY created_at DESC,id DESC LIMIT 101").bind(W,...(cursor??[])).all<Doc&{created_at:string}>();
 return c.json({documents:rows.results.slice(0,100).map(({created_at,...doc})=>doc),next:nextCursor(rows.results,100)});
});
router.get("/usage",async c=>{const W=c.get("workspaceId");const usage=await c.env.DB.prepare("SELECT source_bytes,raw_rows,raw_bytes,canonical_rows FROM workspace_usage WHERE workspace_id=?").bind(W).first();if(!usage)return c.json({code:"WORKSPACE_REQUIRED"},503);return c.json({usage,limits:{source_bytes:104857600,raw_rows:MAX_RAW_ROWS,raw_bytes:MAX_RAW_BYTES,canonical_rows:10000}})});
router.post("/",async c=>{const W=c.get("workspaceId");
 let input;try{input=sourceInit.parse(await bodyJson(c.req.raw,2048))}catch{return c.json({code:"INVALID_DOCUMENT"},422)}
 if(!input.filename.toLowerCase().endsWith("."+input.format))return c.json({code:"FORMAT_MISMATCH"},422);
 const db=c.env.DB;const id=crypto.randomUUID();
 try{
  await db.prepare("INSERT INTO documents(workspace_id,id,filename,mime,byte_size,expected_sha256) VALUES(?,?,?,?,?,?) ON CONFLICT(workspace_id,expected_sha256) DO NOTHING").bind(W,id,input.filename,mimeByFormat[input.format],input.size,input.sha256).run();
 }catch{return c.json({code:"STORAGE_RESERVATION_FAILED"},409)}
 const d=await db.prepare("SELECT id,filename,mime,byte_size,expected_sha256,sha256,status,revision FROM documents WHERE workspace_id=? AND expected_sha256=?").bind(W,input.sha256).first<Doc>();
 if(!d||d.byte_size!==input.size||d.mime!==mimeByFormat[input.format])return c.json({code:"SOURCE_CONFLICT"},409);
 return c.json({document:d,resumed:d.id!==id},d.id===id?201:200);
});
// The database guard checks revision and all financial/history links atomically.
router.delete("/:id",async c=>{
 const W=c.get("workspaceId"),id=c.req.param("id"),db=c.env.DB;
 let revision:number;try{revision=z.object({revision:z.number().int().positive().max(Number.MAX_SAFE_INTEGER)}).strict().parse(await bodyJson(c.req.raw,1024)).revision}catch{return c.json({code:"INVALID_DISCARD"},422)}
 const previous=()=>db.prepare("SELECT expected_revision FROM document_discards WHERE workspace_id=? AND document_id=?").bind(W,id).first<{expected_revision:number}>();
 const old=await previous();if(old)return old.expected_revision===revision?c.json({id,discarded:true,replayed:true}):c.json({code:"DISCARD_CONFLICT"},409);
 const doc=await getDoc(db,W,id);if(!doc)return c.json({code:"NOT_FOUND"},404);
 if(doc.revision!==revision||["committed","partially_committed"].includes(doc.status))return c.json({code:"DISCARD_PROTECTED_OR_STALE"},409);
 try{await db.prepare("INSERT INTO document_discards(workspace_id,document_id,expected_revision) VALUES(?,?,?)").bind(W,id,revision).run()}
 catch{const retry=await previous();return retry?.expected_revision===revision?c.json({id,discarded:true,replayed:true}):c.json({code:"DISCARD_PROTECTED_OR_STALE"},409)}
 return c.json({id,discarded:true});
});
router.get("/:id",async c=>{const W=c.get("workspaceId");const d=await getDoc(c.env.DB,W,c.req.param("id"));return d?c.json({document:d}):c.json({code:"NOT_FOUND"},404)});
router.get("/:id/chunks",async c=>{const W=c.get("workspaceId");
 const d=await getDoc(c.env.DB,W,c.req.param("id"));if(!d)return c.json({code:"NOT_FOUND"},404);
 const rows=await c.env.DB.prepare("SELECT ordinal,length(bytes) AS size,sha256 FROM document_chunks WHERE workspace_id=? AND document_id=? ORDER BY ordinal").bind(W,d.id).all();
 return c.json({document:d,chunks:rows.results,chunkSize:CHUNK_SIZE});
});
router.put("/:id/chunks/:ordinal",async c=>{const W=c.get("workspaceId");
 const d=await getDoc(c.env.DB,W,c.req.param("id"));if(!d)return c.json({code:"NOT_FOUND"},404);
 const ord=c.req.param("ordinal");if(!/^(0|[1-9]\d?)$/.test(ord))return c.json({code:"INVALID_ORDINAL"},422);
 const n=Number(ord),size=Math.min(CHUNK_SIZE,d.byte_size-n*CHUNK_SIZE);if(size<=0)return c.json({code:"INVALID_ORDINAL"},422);
 let bytes:ArrayBuffer;try{bytes=await boundedBody(c.req.raw,CHUNK_SIZE)}catch{return c.json({code:"CHUNK_TOO_LARGE"},413)}
 if(bytes.byteLength!==size)return c.json({code:"CHUNK_SIZE_MISMATCH"},422);
 const hash=await sha256(bytes);
 const existing=()=>c.env.DB.prepare("SELECT sha256,length(bytes) AS size FROM document_chunks WHERE workspace_id=? AND document_id=? AND ordinal=?").bind(W,d.id,n).first<{sha256:string;size:number}>();
 const old=await existing();if(old)return old.sha256===hash&&old.size===size?c.json({ordinal:n,sha256:hash,replayed:true}):c.json({code:"CHUNK_CONFLICT"},409);
 if(d.sha256)return c.json({code:"SOURCE_FINALIZED"},409);
 try{await c.env.DB.prepare("INSERT INTO document_chunks VALUES(?,?,?,?,?)").bind(W,d.id,n,bytes,hash).run()}catch{
  const retry=await existing();return retry?.sha256===hash&&retry.size===size?c.json({ordinal:n,sha256:hash,replayed:true}):c.json({code:"CHUNK_CONFLICT"},409);
 }
 return c.json({ordinal:n,sha256:hash},201);
});
router.post("/:id/finalize",async c=>{const W=c.get("workspaceId");
 const d=await getDoc(c.env.DB,W,c.req.param("id"));if(!d)return c.json({code:"NOT_FOUND"},404);
 if(d.sha256)return c.json({document:d,replayed:true});
 const chunks=await c.env.DB.prepare("SELECT ordinal,bytes FROM document_chunks WHERE workspace_id=? AND document_id=? ORDER BY ordinal").bind(W,d.id).all<{ordinal:number;bytes:number[]}>();
 const expected=Math.ceil(d.byte_size/CHUNK_SIZE);if(chunks.results.length!==expected)return c.json({code:"INCOMPLETE_SOURCE"},409);
 const data=new Uint8Array(d.byte_size);let offset=0;
 for(let i=0;i<expected;i++){const row=chunks.results[i]!;const bytes=new Uint8Array(row.bytes);if(row.ordinal!==i||bytes.length!==Math.min(CHUNK_SIZE,d.byte_size-offset))return c.json({code:"INCOMPLETE_SOURCE"},409);data.set(bytes,offset);offset+=bytes.length}
 const format=(Object.keys(mimeByFormat) as Format[]).find(f=>mimeByFormat[f]===d.mime);
 if(!format||!matchesSignature(format,data))return c.json({code:"INVALID_SIGNATURE"},422);
 if(await sha256(data.buffer)!==d.expected_sha256)return c.json({code:"HASH_MISMATCH"},422);
 await c.env.DB.prepare("UPDATE documents SET sha256=expected_sha256,status='verified',revision=revision+1 WHERE workspace_id=? AND id=? AND sha256 IS NULL").bind(W,d.id).run();
 const saved=await getDoc(c.env.DB,W,d.id);if(!saved?.sha256)return c.json({code:"SOURCE_CONFLICT"},409);
 return c.json({document:saved});
});
router.get("/:id/chunks/:ordinal",async c=>{const W=c.get("workspaceId");
 const d=await getDoc(c.env.DB,W,c.req.param("id"));if(!d||!d.sha256)return c.json({code:"NOT_FOUND"},404);
 const ordinal=c.req.param("ordinal");if(!/^(0|[1-9]\d?)$/.test(ordinal))return c.json({code:"INVALID_ORDINAL"},422);
 const row=await c.env.DB.prepare("SELECT bytes,sha256 FROM document_chunks WHERE workspace_id=? AND document_id=? AND ordinal=?").bind(W,d.id,Number(ordinal)).first<{bytes:number[];sha256:string}>();
 return row?new Response(new Uint8Array(row.bytes),{headers:{"Content-Type":"application/octet-stream","Cache-Control":"no-store","X-Chunk-SHA256":row.sha256}}):c.json({code:"NOT_FOUND"},404);
});
router.post("/:id/staging",async c=>{const W=c.get("workspaceId");
 const d=await getDoc(c.env.DB,W,c.req.param("id"));if(!d||!d.sha256)return c.json({code:"SOURCE_NOT_VERIFIED"},409);
 let rows: z.infer<typeof rawRowSchema>[];try{rows=z.array(rawRowSchema).min(1).max(10).parse(await bodyJson(c.req.raw,65536))}catch{return c.json({code:"INVALID_ROWS"},422)}
 const expectedKind=d.mime===mimeByFormat.csv?"csv":d.mime===mimeByFormat.pdf?"pdf":"excel";
 if(rows.some(r=>r.locator.kind!==expectedKind))return c.json({code:"LOCATOR_MISMATCH"},422);
 const format=(Object.keys(mimeByFormat) as Format[]).find(f=>mimeByFormat[f]===d.mime);
 if(!format||rows.some(r=>!validSourceLocator(r,format,d.byte_size)))return c.json({code:"INVALID_LOCATOR"},422);
 if(new Set(rows.map(locatorKey)).size!==rows.length)return c.json({code:"DUPLICATE_LOCATOR"},422);
 const db=c.env.DB;const job=await db.prepare("SELECT state FROM import_jobs WHERE workspace_id=? AND document_id=? AND generation=1").bind(W,d.id).first<{state:string}>();
 if(job&&job.state!=="staging")return c.json({code:"STAGING_CLOSED"},409);
 // Existing locator may be retried only with byte-identical serialized evidence.
 const stmts=[db.prepare("INSERT INTO import_jobs(workspace_id,document_id,generation,state) VALUES(?,?,1,'staging') ON CONFLICT DO NOTHING").bind(W,d.id)];
 for(const r of rows){
  const key=locatorKey(r),loc=JSON.stringify(r.locator),raw=JSON.stringify({cells:r.cells,positions:r.positions,issues:r.issues});
  const existing=await db.prepare("SELECT locator_json,raw_json FROM raw_transactions WHERE workspace_id=? AND document_id=? AND generation=1 AND locator_key=?").bind(W,d.id,key).first<{locator_json:string;raw_json:string}>();
  if(existing){if(existing.locator_json!==loc||existing.raw_json!==raw)return c.json({code:"ROW_CONFLICT"},409);continue}
  stmts.push(db.prepare("INSERT INTO raw_transactions(workspace_id,id,document_id,generation,locator_key,locator_json,raw_json,disposition,reason) VALUES(?,?,?,1,?,?,?,'candidate',?)").bind(W,crypto.randomUUID(),d.id,key,loc,raw,r.issues.join("; ")||null));
 }
 try{await db.batch(stmts)}catch(e){if(e instanceof Error&&e.message.includes("raw evidence budget exceeded"))return c.json({code:"RAW_STORAGE_LIMIT",message:"Extracted evidence limit reached. Discard unneeded uncommitted imports."},409);return c.json({code:"STAGING_CONFLICT"},409)}
 return c.json({accepted:rows.length});
});
router.post("/:id/staging/complete",async c=>{const W=c.get("workspaceId");
 const d=await getDoc(c.env.DB,W,c.req.param("id"));if(!d||!d.sha256)return c.json({code:"SOURCE_NOT_VERIFIED"},409);
 let count:number;try{count=z.object({count:z.number().int().min(1).max(MAX_ROWS)}).strict().parse(await bodyJson(c.req.raw,1024)).count}catch{return c.json({code:"INVALID_COUNT"},422)}
 const db=c.env.DB;
 try{await db.batch([db.prepare("UPDATE import_jobs SET state='ready',expected_rows=? WHERE workspace_id=? AND document_id=? AND generation=1 AND state IN ('staging','ready')").bind(count,W,d.id),db.prepare("UPDATE documents SET status='needs_mapping',revision=revision+1 WHERE workspace_id=? AND id=? AND status IN ('verified','needs_mapping') AND EXISTS(SELECT 1 FROM import_jobs WHERE workspace_id=? AND document_id=? AND generation=1 AND state='ready')").bind(W,d.id,W,d.id)])}catch{return c.json({code:"ROW_COUNT_MISMATCH"},409)}
 const job=await db.prepare("SELECT state FROM import_jobs WHERE workspace_id=? AND document_id=? AND generation=1").bind(W,d.id).first<{state:string}>();
 return job?.state==="ready"?c.json({status:"needs_mapping",count}):c.json({code:"STAGING_NOT_READY"},409);
});
router.get("/:id/preview",async c=>{const W=c.get("workspaceId");
 const d=await getDoc(c.env.DB,W,c.req.param("id"));if(!d)return c.json({code:"NOT_FOUND"},404);
 const offset=Number(c.req.query("offset")??0);if(!Number.isInteger(offset)||offset<0||offset>MAX_ROWS)return c.json({code:"INVALID_OFFSET"},422);
 const result=await c.env.DB.prepare("SELECT id,locator_json,raw_json,disposition FROM raw_transactions WHERE workspace_id=? AND document_id=? AND generation=1 ORDER BY rowid LIMIT 51 OFFSET ?").bind(W,d.id,offset).all<{id:string;locator_json:string;raw_json:string;disposition:string}>();
 return c.json({document:d,rows:result.results.slice(0,50).map(r=>({id:r.id,locator:JSON.parse(r.locator_json),...JSON.parse(r.raw_json),disposition:r.disposition})),next:result.results.length>50?offset+50:null});
});
export default router;
