import type {ScopedEnv} from "./auth";
import {Hono} from "hono";
import {z} from "zod";
import {readCursor,nextCursor} from "./pagination";
import {transactionCandidateSchema,transactionDateSchema} from "../shared/contracts";
import {approvalTypeSchema} from "../shared/normalization";
import {parseMinor,toD1Amount,formatMinor} from "../shared/money";
const app=new Hono<ScopedEnv>();
const fields={id:z.uuid(),date:transactionDateSchema,description:z.string().trim().min(1).max(4096),amount:z.string().max(32),type:approvalTypeSchema,reason:z.string().trim().min(3).max(300)};
async function body(req:Request){
 if(!req.headers.get("content-type")?.startsWith("application/json"))throw Error("JSON required");
 const reader=req.body?.getReader();if(!reader)throw Error("Body required");const buf=new Uint8Array(16384);let offset=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>buf.length){await reader.cancel();throw Error("Body limit")}buf.set(value,offset);offset+=value.length}}finally{reader.releaseLock()}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buf.subarray(0,offset)));
}
app.use("*",async(c,next)=>{if(!["GET","HEAD"].includes(c.req.method)){const origin=c.req.header("Origin");if(c.req.header("X-SmartSpend-Request")!=="1"||(origin&&origin!==new URL(c.req.url).origin))return c.json({code:"INVALID_ORIGIN"},403)}await next()});
app.get("/queue",async c=>{const W=c.get("workspaceId");
 const offset=Number(c.req.query("offset")??0);if(!Number.isInteger(offset)||offset<0||offset>10000)return c.json({code:"INVALID_OFFSET"},422);
 const db=c.env.DB;
 const r=await db.prepare("SELECT n.raw_id,n.document_id,n.version,n.disposition,n.transaction_date,n.description,n.amount_minor,n.reason,m.balance_status,a.currency,d.filename,r.locator_json,r.raw_json,t.type AS linked_type FROM normalized_rows n JOIN document_mappings m ON m.workspace_id=n.workspace_id AND m.document_id=n.document_id AND m.version=n.version JOIN documents d ON d.workspace_id=n.workspace_id AND d.id=n.document_id JOIN accounts a ON a.workspace_id=m.workspace_id AND a.id=m.account_id JOIN raw_transactions r ON r.workspace_id=n.workspace_id AND r.id=n.raw_id LEFT JOIN transaction_sources s ON s.workspace_id=n.workspace_id AND s.raw_id=n.raw_id LEFT JOIN transactions t ON t.workspace_id=s.workspace_id AND t.id=s.transaction_id WHERE n.workspace_id=? AND m.state='ready' AND n.version=(SELECT max(version) FROM document_mappings WHERE workspace_id=n.workspace_id AND document_id=n.document_id) AND n.disposition IN ('candidate','invalid') AND (t.id IS NULL OR t.review_status<>'approved') ORDER BY d.created_at,n.document_id,n.raw_id LIMIT 26 OFFSET ?").bind(W,offset).all<{amount_minor:number|null;currency:string;raw_json:string;locator_json:string}>();
 return c.json({rows:r.results.slice(0,25).map(({amount_minor,raw_json,locator_json,...x})=>({...x,amount:amount_minor===null?null:formatMinor(BigInt(amount_minor),x.currency),source:JSON.parse(raw_json),locator:JSON.parse(locator_json)})),next:r.results.length>25?offset+25:null});
});
app.get("/transactions/:id",async c=>{const W=c.get("workspaceId");
 const db=c.env.DB,id=c.req.param("id");
 const t=await db.prepare("SELECT id,account_id,transaction_date,description,effective_description,amount_minor,currency,type,payment_method,reference_number,revision FROM transactions WHERE workspace_id=? AND id=? AND review_status='approved' AND superseded_by IS NULL").bind(W,id).first<{amount_minor:number;currency:string}>();
 if(!t)return c.json({code:"NOT_FOUND"},404);
 const {amount_minor,...rest}=t;
 let cursor;try{cursor=readCursor(c.req.query("cursor"))}catch{return c.json({code:"INVALID_CURSOR"},422)}
 const audit=await db.prepare("SELECT id,action,reason,before_json,after_json,created_at FROM audit_events WHERE workspace_id=? AND entity_type='transaction' AND entity_id=?"+(cursor?" AND (created_at,id)<(?,?)":"")+" ORDER BY created_at DESC,id DESC LIMIT 51").bind(W,id,...(cursor??[])).all<{id:string;action:string;reason:string;before_json:string|null;after_json:string|null;created_at:string}>();
 return c.json({transaction:{...rest,amount:formatMinor(BigInt(amount_minor),t.currency)},audit:audit.results.slice(0,50),auditNext:nextCursor(audit.results,50)});
});
app.post("/transactions/:id/correct",async c=>{const W=c.get("workspaceId");
 let p;try{p=z.object({...fields,revision:z.number().int().positive(),paymentMethod:z.string().trim().min(1).max(64)}).strict().parse(await body(c.req.raw))}catch{return c.json({code:"INVALID_CORRECTION"},422)}
 const db=c.env.DB,id=c.req.param("id");
 const t=await db.prepare("SELECT account_id,currency,reference_number FROM transactions WHERE workspace_id=? AND id=?").bind(W,id).first<{account_id:string;currency:string;reference_number:string|null}>();
 if(!t)return c.json({code:"NOT_FOUND"},404);
 if(!transactionCandidateSchema.safeParse({accountId:t.account_id,transactionDate:p.date,description:p.description,amount:p.amount,currency:t.currency,type:p.type,paymentMethod:p.paymentMethod,reference:t.reference_number}).success)return c.json({code:"INVALID_FINANCIAL_VALUES"},422);
 const minor=toD1Amount(parseMinor(p.amount,t.currency));
 const existing=()=>db.prepare("SELECT * FROM transaction_corrections WHERE workspace_id=? AND id=?").bind(W,p.id).first<{transaction_id:string;expected_revision:number;corrected_date:string;corrected_description:string;amount_minor:number;type:string;payment_method:string;reason:string}>();
 const replay=(x:Awaited<ReturnType<typeof existing>>)=>x&&x.transaction_id===id&&x.expected_revision===p.revision&&x.corrected_date===p.date&&x.corrected_description===p.description&&x.amount_minor===minor&&x.type===p.type&&x.payment_method===p.paymentMethod&&x.reason===p.reason;
 try{const x=await existing();if(x)return replay(x)?c.json({id:p.id,replayed:true}):c.json({code:"COMMAND_CONFLICT"},409);
 await db.prepare("INSERT INTO transaction_corrections(workspace_id,id,transaction_id,expected_revision,corrected_date,corrected_description,amount_minor,type,payment_method,reason) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(W,p.id,id,p.revision,p.date,p.description,minor,p.type,p.paymentMethod,p.reason).run()
 }catch{if(replay(await existing()))return c.json({id:p.id,replayed:true});return c.json({code:"CORRECTION_BLOCKED",message:"Stale revision, linked reconciliation, possible duplicate, or statement balance would be affected. Review source and links first."},409)}
 return c.json({id:p.id,replayed:false},201);
});
app.post("/sources/correct",async c=>{const W=c.get("workspaceId");
 let p;try{p=z.object({...fields,documentId:z.uuid(),rawId:z.uuid(),version:z.number().int().positive()}).strict().parse(await body(c.req.raw))}catch{return c.json({code:"INVALID_SOURCE_CORRECTION"},422)}
 const db=c.env.DB;
 const m=await db.prepare("SELECT m.account_id,a.currency FROM document_mappings m JOIN accounts a ON a.workspace_id=m.workspace_id AND a.id=m.account_id WHERE m.workspace_id=? AND m.document_id=? AND m.version=?").bind(W,p.documentId,p.version).first<{account_id:string;currency:string}>();
 if(!m)return c.json({code:"MAPPING_NOT_FOUND"},404);
 if(!transactionCandidateSchema.safeParse({accountId:m.account_id,transactionDate:p.date,description:p.description,amount:p.amount,currency:m.currency,type:p.type,paymentMethod:"unknown",reference:null}).success)return c.json({code:"INVALID_FINANCIAL_VALUES"},422);
 const minor=toD1Amount(parseMinor(p.amount,m.currency));
 const existing=()=>db.prepare("SELECT * FROM source_corrections WHERE workspace_id=? AND id=?").bind(W,p.id).first<{document_id:string;raw_id:string;version:number;transaction_id:string;corrected_date:string;corrected_description:string;amount_minor:number;type:string;reason:string}>();
 const replay=(x:Awaited<ReturnType<typeof existing>>)=>x&&x.document_id===p.documentId&&x.raw_id===p.rawId&&x.version===p.version&&x.corrected_date===p.date&&x.corrected_description===p.description&&x.amount_minor===minor&&x.type===p.type&&x.reason===p.reason;
 const tid=crypto.randomUUID();
 try{const x=await existing();if(x)return replay(x)?c.json({transactionId:x.transaction_id,replayed:true}):c.json({code:"COMMAND_CONFLICT"},409);
 await db.prepare("INSERT INTO source_corrections(workspace_id,id,document_id,version,raw_id,transaction_id,corrected_date,corrected_description,amount_minor,type,reason) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind(W,p.id,p.documentId,p.version,p.rawId,tid,p.date,p.description,minor,p.type,p.reason).run()
 }catch{const x=await existing();if(replay(x))return c.json({transactionId:x!.transaction_id,replayed:true});return c.json({code:"SOURCE_CORRECTION_BLOCKED",message:"Source already resolved, stale mapping, possible duplicate, or statement requires balance reconciliation."},409)}
 return c.json({transactionId:tid,replayed:false},201)
});
export default app;
