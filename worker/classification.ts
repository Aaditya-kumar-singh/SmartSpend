import type {ScopedEnv} from "./auth";
import {Hono} from "hono";
import {z} from "zod";
import {normalizeText,suggest,type Rule,type ClassInput} from "../shared/classification";
import {formatMinor} from "../shared/money";
const app=new Hono<ScopedEnv>();
const reason=z.string().trim().min(3).max(300),id=z.string().min(1).max(80),uuid=z.uuid();
const name=z.string().trim().min(1).max(80).refine(v=>!!normalizeText(v)&&!/[\x00-\x1f\x7f]/.test(v));
const allowedTypes=z.enum(["purchase","purchase_refund","gateway_sale","gateway_refund"]);
async function json(req:Request):Promise<unknown>{
 if(!req.headers.get("content-type")?.startsWith("application/json"))throw Error("JSON required");
 const reader=req.body?.getReader();if(!reader)throw Error("Body required");const buf=new Uint8Array(8192);let offset=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>buf.length){await reader.cancel();throw Error("Body limit")}buf.set(value,offset);offset+=value.length}}finally{reader.releaseLock()}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buf.subarray(0,offset)));
}
app.use("*",async(c,next)=>{if(!["GET","HEAD"].includes(c.req.method)){const origin=c.req.header("Origin");if(c.req.header("X-SmartSpend-Request")!=="1"||(origin&&origin!==new URL(c.req.url).origin))return c.json({code:"INVALID_ORIGIN"},403)}await next()});
type Category={id:string;name:string;archived:number};
type Row=ClassInput&{id:string;transaction_revision:number;revision:number;source:string|null;category_id:string|null;merchant:string|null;explanation:string|null;currency:string;amount_minor:number;transaction_date:string;account_name:string;inherited_category:string|null;inherited_merchant:string|null;has_refund_link:number};
const rowSelect="SELECT t.id,t.revision AS transaction_revision,t.account_id,a.type AS account_type,a.name AS account_name,coalesce(t.effective_description,t.description) AS description,t.type,t.payment_method,t.currency,t.amount_minor,t.transaction_date,t.category_id,m.name AS merchant,coalesce(s.revision,0) AS revision,s.source,s.reason AS explanation, CASE WHEN t.type='reversal' THEN (SELECT coalesce(o.category_id,'uncategorized') FROM reversal_decisions d JOIN transactions o ON o.workspace_id=d.workspace_id AND o.id=d.original_id WHERE d.workspace_id=t.workspace_id AND d.reversal_id=t.id AND d.state='confirmed') WHEN t.type='purchase_refund' THEN (SELECT CASE WHEN sum(l.allocated_minor)=t.amount_minor AND count(DISTINCT coalesce(o.category_id,'uncategorized'))=1 THEN min(coalesce(o.category_id,'uncategorized')) END FROM reconciliation_links l JOIN transactions o ON o.workspace_id=l.workspace_id AND o.id=l.left_id WHERE l.workspace_id=t.workspace_id AND l.right_id=t.id AND l.kind='purchase_refund' AND l.state='confirmed') END AS inherited_category, CASE WHEN t.type='reversal' THEN (SELECT om.name FROM reversal_decisions d JOIN transactions o ON o.workspace_id=d.workspace_id AND o.id=d.original_id LEFT JOIN merchants om ON om.workspace_id=o.workspace_id AND om.id=o.merchant_id WHERE d.workspace_id=t.workspace_id AND d.reversal_id=t.id AND d.state='confirmed') WHEN t.type='purchase_refund' THEN (SELECT CASE WHEN count(DISTINCT coalesce(o.merchant_id,''))=1 THEN min(om.name) END FROM reconciliation_links l JOIN transactions o ON o.workspace_id=l.workspace_id AND o.id=l.left_id LEFT JOIN merchants om ON om.workspace_id=o.workspace_id AND om.id=o.merchant_id WHERE l.workspace_id=t.workspace_id AND l.right_id=t.id AND l.kind='purchase_refund' AND l.state='confirmed') END AS inherited_merchant, EXISTS(SELECT 1 FROM reconciliation_links l WHERE l.workspace_id=t.workspace_id AND l.right_id=t.id AND l.kind='purchase_refund' AND l.state='confirmed') AS has_refund_link FROM transactions t JOIN accounts a ON a.workspace_id=t.workspace_id AND a.id=t.account_id LEFT JOIN merchants m ON m.workspace_id=t.workspace_id AND m.id=t.merchant_id LEFT JOIN classification_state s ON s.workspace_id=t.workspace_id AND s.transaction_id=t.id WHERE t.workspace_id=? AND t.review_status='approved' AND t.superseded_by IS NULL";
async function settings(db:D1Database,W:string){
 const [v,c,r]=await db.batch([db.prepare("SELECT version FROM classification_settings WHERE workspace_id=?").bind(W),db.prepare("SELECT id,name,archived FROM categories WHERE workspace_id=? ORDER BY name").bind(W),db.prepare("SELECT * FROM classification_rules WHERE workspace_id=? ORDER BY priority DESC,id").bind(W)]);
 return {version:(v!.results[0] as {version:number}).version,categories:c!.results as Category[],rules:r!.results as Rule[]};
}
const active=(s:Awaited<ReturnType<typeof settings>>)=>new Set(s.categories.filter(c=>!c.archived).map(c=>c.id));
const proposal=(row:Row,s:Awaited<ReturnType<typeof settings>>)=>{
 const inherited=row.inherited_category?{categoryId:row.inherited_category,merchant:row.inherited_merchant}:undefined;
 const q=suggest(row,s.rules,active(s),inherited);
 if(row.has_refund_link&&!inherited)return {...q,categoryId:"uncategorized",merchant:null,source:"inherited" as const,review:true,explanation:"Split or partial refund: reports use original-category allocations; any saved category applies only to the unallocated remainder."};
 return q;
};
app.get("/settings",async c=>{const W=c.get("workspaceId");return c.json(await settings(c.env.DB,W))});
app.post("/categories",async c=>{const W=c.get("workspaceId");
 let p;try{p=z.object({id:uuid,name}).strict().parse(await json(c.req.raw))}catch{return c.json({code:"INVALID_CATEGORY"},422)}
 try{await c.env.DB.prepare("INSERT INTO categories(workspace_id,id,name,normalized_name) VALUES(?,?,?,?)").bind(W,p.id,p.name,normalizeText(p.name)).run()}catch{return c.json({code:"CATEGORY_CONFLICT"},409)}
 return c.json({id:p.id},201);
});
app.post("/categories/:id/archive",async c=>{const W=c.get("workspaceId");
 const cat=c.req.param("id");if(!uuid.safeParse(cat).success)return c.json({code:"DEFAULT_CATEGORY_PROTECTED"},422);
 const db=c.env.DB;const r=await db.prepare("UPDATE categories SET archived=1 WHERE workspace_id=? AND id=? AND archived=0").bind(W,cat).run();return c.json({archived:r.meta.changes===1});
});
app.post("/rules",async c=>{const W=c.get("workspaceId");
 let p;try{p=z.object({id:uuid,pattern:z.string().trim().min(3).max(120),mode:z.enum(["exact","contains"]),accountId:uuid.nullable(),type:allowedTypes,priority:z.number().int().min(1).max(100),categoryId:id.nullable(),merchant:name.nullable(),reason}).strict().parse(await json(c.req.raw));if(normalizeText(p.pattern).length<3||!p.categoryId&&!p.merchant)throw Error("Invalid pattern")}catch{return c.json({code:"INVALID_RULE"},422)}
 const db=c.env.DB,s=await settings(db,W);if(p.categoryId&&!active(s).has(p.categoryId))return c.json({code:"CATEGORY_UNAVAILABLE"},422);
 try{await db.prepare("INSERT INTO classification_rules(workspace_id,id,pattern,mode,account_id,type,priority,category_id,merchant_name,reason) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(W,p.id,normalizeText(p.pattern),p.mode,p.accountId,p.type,p.priority,p.categoryId,p.merchant,p.reason).run()}catch{return c.json({code:"RULE_CONFLICT"},409)}
 return c.json({id:p.id},201);
});
app.post("/rules/:id/disable",async c=>{const W=c.get("workspaceId");const r=await c.env.DB.prepare("UPDATE classification_rules SET enabled=0 WHERE workspace_id=? AND id=? AND enabled=1").bind(W,c.req.param("id")).run();return c.json({disabled:r.meta.changes===1})});
app.get("/preview",async c=>{const W=c.get("workspaceId");
 const offset=Number(c.req.query("offset")??0);if(!Number.isInteger(offset)||offset<0||offset>10000)return c.json({code:"INVALID_OFFSET"},422);
 const db=c.env.DB,s=await settings(db,W);
 const r=await db.prepare(rowSelect+" ORDER BY t.transaction_date DESC,t.id LIMIT 11 OFFSET ?").bind(W,offset).all<Row>();
 return c.json({version:s.version,rows:r.results.slice(0,10).map(row=>({...row,amount:formatMinor(BigInt(row.amount_minor),row.currency),suggestion:proposal(row,s)})),next:r.results.length>10?offset+10:null});
});
const selection=z.object({id:uuid,revision:z.number().int().nonnegative(),transactionRevision:z.number().int().positive()}).strict();
app.post("/apply",async c=>{const W=c.get("workspaceId");
 let p;try{p=z.object({id:uuid,version:z.number().int().positive(),rows:z.array(selection).min(1).max(10),mode:z.enum(["suggested","manual"]),categoryId:id.optional(),merchant:name.nullable().optional(),reason}).strict().parse(await json(c.req.raw));if(new Set(p.rows.map(r=>r.id)).size!==p.rows.length||p.mode==="manual"&&!p.categoryId||p.mode==="suggested"&&(p.categoryId!==undefined||p.merchant!==undefined))throw Error("Invalid selection")}catch{return c.json({code:"INVALID_CLASSIFICATION"},422)}
 const db=c.env.DB;
 // Payload fingerprint stored separately in command audit JSON; compare retry before stale checks.
 const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(p))))).map(x=>x.toString(16).padStart(2,'0')).join('');
 const old=()=>db.prepare("SELECT payload_hash,response_json FROM idempotency_requests WHERE workspace_id=? AND operation='classify' AND key=?").bind(W,p.id).first<{payload_hash:string;response_json:string}>();
 const previous=await old();if(previous)return previous.payload_hash===fingerprint?c.json(JSON.parse(previous.response_json)):c.json({code:"COMMAND_CONFLICT"},409);
 const s=await settings(db,W);if(s.version!==p.version)return c.json({code:"STALE_SETTINGS"},409);
 const cats=active(s);if(p.categoryId&&!cats.has(p.categoryId))return c.json({code:"CATEGORY_UNAVAILABLE"},422);
 const selected=await db.prepare(rowSelect+" AND t.id IN ("+p.rows.map(()=>"?").join(",")+")").bind(W,...p.rows.map(r=>r.id)).all<Row>();
 if(selected.results.length!==p.rows.length)return c.json({code:"STALE_TRANSACTION"},409);
 const changes=[];
 for(const r of selected.results){
  const e=p.rows.find(x=>x.id===r.id)!;
  if(e.revision!==r.revision||e.transactionRevision!==r.transaction_revision)return c.json({code:"STALE_TRANSACTION"},409);
  const q=proposal(r,s);
  if(p.mode==="suggested"&&(q.review||r.source==="manual"))return c.json({code:"MANUAL_REVIEW_REQUIRED"},409);
  const merchant=p.mode==="manual"?(p.merchant===undefined?r.merchant:p.merchant):q.merchant;
  const key=merchant?"merchant:"+normalizeText(merchant):null;
  changes.push({id:r.id,revision:r.revision,transactionRevision:r.transaction_revision,categoryId:p.mode==="manual"?p.categoryId:q.categoryId,merchant,merchantKey:key,paymentMethod:q.paymentMethod,source:p.mode==="manual"?"manual":q.source,explanation:p.mode==="manual"?p.reason:q.explanation});
 }
 const response={id:p.id,updated:changes.length};
 try{await db.batch([db.prepare("INSERT INTO classification_commands(workspace_id,id,settings_version,changes_json,reason) VALUES(?,?,?,?,?)").bind(W,p.id,p.version,JSON.stringify(changes),p.reason),db.prepare("INSERT INTO idempotency_requests VALUES(?,'classify',?,?,?)").bind(W,p.id,fingerprint,JSON.stringify(response))])}catch{const retry=await old();if(retry?.payload_hash===fingerprint)return c.json(JSON.parse(retry.response_json));return c.json({code:"CLASSIFICATION_CONFLICT"},409)}
 return c.json(response,201);
});
export default app;
