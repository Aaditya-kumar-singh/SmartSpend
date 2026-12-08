import type {ScopedEnv} from "./auth";
import {Hono} from "hono";
import {z} from "zod";
import {accountSchema,accountEditSchema,mappingSchema,normalizeRow,sourceMoney,balanceStatus,approvalTypeSchema,type Account,type VersionedAccount,type MappingConfig} from "../shared/normalization";
import {formatMinor,parseMinor,toD1Amount} from "../shared/money";
import {transactionCandidateSchema} from "../shared/contracts";
import type {RawRow} from "../shared/ingestion";
type Env={DB:D1Database;APP_MODE?:string};
type MappingRecord={version:number;account_id:string;header_id:string;config_json:string;state:string;balance_status:string|null;balance_json:string|null;currency:string;type:string};
type Source={id:string;locator_json:string;raw_json:string};
const app=new Hono<ScopedEnv>();
app.use("*",async(c,next)=>{
 if(!["GET","HEAD"].includes(c.req.method)){
  const origin=c.req.header("Origin");
  if(c.req.header("X-SmartSpend-Request")!=="1"||(origin&&origin!==new URL(c.req.url).origin))return c.json({code:"INVALID_ORIGIN"},403);
 }
 await next();
});
async function json(req:Request):Promise<unknown>{
 if(!req.headers.get("content-type")?.startsWith("application/json"))throw Error("JSON required");
 const reader=req.body?.getReader();if(!reader)throw Error("Body required");const buf=new Uint8Array(8192);let offset=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>buf.length){await reader.cancel();throw Error("Body limit")}buf.set(value,offset);offset+=value.length}}finally{reader.releaseLock()}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buf.subarray(0,offset)));
}
const mapping=(db:D1Database,W:string,id:string)=>db.prepare("SELECT m.*,a.currency,a.type FROM document_mappings m JOIN accounts a ON a.workspace_id=m.workspace_id AND a.id=m.account_id WHERE m.workspace_id=? AND m.document_id=? ORDER BY m.version DESC LIMIT 1").bind(W,id).first<MappingRecord>();
const source=(db:D1Database,W:string,id:string,rawId:string)=>db.prepare("SELECT id,locator_json,raw_json FROM raw_transactions WHERE workspace_id=? AND document_id=? AND generation=1 AND id=?").bind(W,id,rawId).first<Source>();
const decode=(r:Source):RawRow=>({locator:JSON.parse(r.locator_json),...JSON.parse(r.raw_json)});
app.get("/accounts",async c=>{
 const W=c.get("workspaceId"),after=c.req.query("after")??"";
 if(after&&!z.uuid().safeParse(after).success)return c.json({code:"INVALID_CURSOR"},422);
 const rows=(await c.env.DB.prepare("SELECT id,name,institution,type,currency,masked_identifier,owner_confirmed,revision,archived FROM accounts WHERE workspace_id=? AND id>? ORDER BY id LIMIT 201").bind(W,after).all<VersionedAccount>()).results;
 const accounts=rows.slice(0,200);
 return c.json({accounts,next:rows.length>200?accounts.at(-1)!.id:null});
});
app.post("/accounts",async c=>{const W=c.get("workspaceId");
 let p;try{p=accountSchema.extend({id:z.uuid()}).parse(await json(c.req.raw))}catch{return c.json({code:"INVALID_ACCOUNT"},422)}
 const db=c.env.DB;
 await db.prepare("INSERT INTO accounts(workspace_id,id,institution,name,masked_identifier,type,currency,owner_confirmed) VALUES(?,?,?,?,?,?,?,1) ON CONFLICT(workspace_id,id) DO NOTHING").bind(W,p.id,p.institution,p.name,p.maskedIdentifier??null,p.type,p.currency).run();
 const a=await db.prepare("SELECT id,name,institution,type,currency,masked_identifier,owner_confirmed,revision,archived FROM accounts WHERE workspace_id=? AND id=?").bind(W,p.id).first<VersionedAccount>();
 if(!a||a.name!==p.name||a.institution!==p.institution||a.currency!==p.currency||a.type!==p.type||a.masked_identifier!==(p.maskedIdentifier??null))return c.json({code:"ACCOUNT_CONFLICT"},409);
 return c.json({account:a},201);
});
// Metadata and lifecycle changes preserve identity. Audit, revision and report invalidation commit atomically.
app.patch("/accounts/:id",async c=>{
 const W=c.get("workspaceId"),id=c.req.param("id"),db=c.env.DB;
 if(c.get("sessionMode")==="demo")return c.json({code:"DEMO_ACCOUNT_EDIT_DISABLED"},403);
 let p;try{if(!z.uuid().safeParse(id).success)throw Error("Invalid ID");p=accountEditSchema.parse(await json(c.req.raw))}catch{return c.json({code:"INVALID_ACCOUNT_EDIT"},422)}
 const event=crypto.randomUUID(),archived=p.archived===undefined?null:Number(p.archived);
 const [audit,updated,,selected]=await db.batch<VersionedAccount>([
  db.prepare("INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason,before_json,after_json) SELECT workspace_id,?,'local-user','account',id,CASE WHEN archived<>coalesce(?,archived) THEN CASE WHEN ?=1 THEN 'account_archive' ELSE 'account_restore' END ELSE 'account_metadata_edit' END,?,json_object('name',name,'institution',institution,'archived',archived,'revision',revision),json_object('name',?,'institution',?,'archived',coalesce(?,archived),'revision',revision+1) FROM accounts WHERE workspace_id=? AND id=? AND revision=? AND (name<>? OR institution<>? OR archived<>coalesce(?,archived))").bind(event,archived,archived,p.reason,p.name,p.institution,archived,W,id,p.revision,p.name,p.institution,archived),
  db.prepare("UPDATE accounts SET name=?,institution=?,archived=coalesce(?,archived),revision=revision+1 WHERE workspace_id=? AND id=? AND revision=? AND EXISTS(SELECT 1 FROM audit_events WHERE workspace_id=? AND id=?)").bind(p.name,p.institution,archived,W,id,p.revision,W,event),
  db.prepare("UPDATE workspace_usage SET ledger_version=ledger_version+1 WHERE workspace_id=? AND EXISTS(SELECT 1 FROM audit_events WHERE workspace_id=? AND id=?)").bind(W,W,event),
  db.prepare("SELECT id,name,institution,type,currency,masked_identifier,owner_confirmed,revision,archived FROM accounts WHERE workspace_id=? AND id=?").bind(W,id)
 ]);
 const account=selected?.results?.[0];
 if(!account)return c.json({code:"ACCOUNT_NOT_FOUND"},404);
 if(audit?.meta.changes===1&&updated?.meta.changes===1)return c.json({account,changed:true});
 if(account.revision===p.revision&&account.name===p.name&&account.institution===p.institution&&(archived===null||account.archived===archived))return c.json({account,changed:false});
 return c.json({code:"ACCOUNT_STALE"},409);
});
app.get("/documents/:id/mapping",async c=>{const W=c.get("workspaceId");
 const m=await mapping(c.env.DB,W,c.req.param("id"));
 return c.json({mapping:m?{...m,config:JSON.parse(m.config_json),balance:m.balance_json?JSON.parse(m.balance_json):null}:null});
});
app.post("/documents/:id/mapping",async c=>{const W=c.get("workspaceId");
 let p;try{p=z.object({revision:z.number().int().positive(),config:mappingSchema}).strict().parse(await json(c.req.raw))}catch{return c.json({code:"INVALID_MAPPING"},422)}
 const id=c.req.param("id"),db=c.env.DB;
 const [a,h,m]=await Promise.all([db.prepare("SELECT id,name,institution,type,currency,masked_identifier,owner_confirmed,revision,archived FROM accounts WHERE workspace_id=? AND id=?").bind(W,p.config.accountId).first<VersionedAccount>(),source(db,W,id,p.config.headerId),mapping(db,W,id)]);
 if(!a||!a.owner_confirmed||!h)return c.json({code:"ACCOUNT_OR_HEADER_NOT_FOUND"},422);
 const header=decode(h),config=p.config;
 const cols=[config.date,config.description,config.reference,config.balance,...(config.mode==="split"?[config.debit,config.credit]:config.mode==="direction"?[config.amount,config.direction]:[config.amount])];
 if(cols.some(x=>x!==undefined&&(x>=header.cells.length||!header.cells[x]?.trim())))return c.json({code:"INVALID_HEADER_COLUMNS"},422);
 try{if(config.opening!==undefined){sourceMoney(config.opening,a.currency,config.grouping);sourceMoney(config.closing!,a.currency,config.grouping)}}catch{return c.json({code:"INVALID_BALANCES"},422)}
 const serialized=JSON.stringify(config);
 if(m&&m.config_json===serialized)return c.json({version:m.version,state:m.state,replayed:true});
 if(a.archived)return c.json({code:"ACCOUNT_ARCHIVED"},409);
 if((m?.version??0)>=5)return c.json({code:"MAPPING_VERSION_LIMIT"},409);
 try{
  await db.prepare("INSERT INTO document_mappings(workspace_id,document_id,version,account_id,header_id,config_json,expected_revision) VALUES(?,?,?,?,?,?,?)").bind(W,id,(m?.version??0)+1,a.id,h.id,serialized,p.revision).run();
 }catch{return c.json({code:"MAPPING_STALE_OR_LOCKED"},409)}
 return c.json({version:(m?.version??0)+1,state:"normalizing"},201);
});
app.post("/documents/:id/normalize",async c=>{const W=c.get("workspaceId");
 let p;try{p=z.object({version:z.number().int().positive()}).strict().parse(await json(c.req.raw))}catch{return c.json({code:"INVALID_VERSION"},422)}
 const db=c.env.DB,id=c.req.param("id"),m=await mapping(db,W,id);
 if(!m||m.version!==p.version)return c.json({code:"STALE_MAPPING"},409);
 if(m.state==="ready")return c.json({done:true,balance:JSON.parse(m.balance_json!)});
 const raw=await source(db,W,id,m.header_id);if(!raw)return c.json({code:"HEADER_MISSING"},409);
 const header=decode(raw),config=JSON.parse(m.config_json) as MappingConfig;
 // The server selects outstanding source records, not arbitrary client values.
 const batch=await db.prepare("SELECT r.id,r.locator_json,r.raw_json FROM raw_transactions r WHERE r.workspace_id=? AND r.document_id=? AND r.generation=1 AND NOT EXISTS(SELECT 1 FROM normalized_rows n WHERE n.workspace_id=r.workspace_id AND n.document_id=r.document_id AND n.version=? AND n.raw_id=r.id) ORDER BY r.rowid LIMIT 10").bind(W,id,m.version).all<Source>();
 if(batch.results.length){
  const stmts=batch.results.map(r=>{
   const n=normalizeRow(decode(r),header,config,m.currency);
   return db.prepare("INSERT INTO normalized_rows(workspace_id,document_id,version,raw_id,disposition,transaction_date,description,amount_minor,reference_number,balance_minor,reason) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING").bind(W,id,m.version,r.id,n.disposition,n.date??null,n.description??null,n.amount===undefined?null:toD1Amount(parseMinor(n.amount,m.currency)),n.reference??null,n.balance===undefined?null:Number(parseMinor(n.balance,m.currency)),n.reason??null);
  });
  try{await db.batch(stmts)}catch{return c.json({code:"NORMALIZATION_CONFLICT"},409)}
  return c.json({done:false,processed:batch.results.length});
 }
 const stats=await db.prepare("SELECT count(*) AS total,coalesce(sum(disposition='invalid'),0) AS invalid,coalesce(sum(disposition='candidate'),0) AS candidates,coalesce(sum(amount_minor),0) AS net FROM normalized_rows WHERE workspace_id=? AND document_id=? AND version=?").bind(W,id,m.version).first<{total:number;invalid:number;candidates:number;net:number}>();
 if(!stats)return c.json({code:"NORMALIZATION_INCOMPLETE"},409);
 const card=m.type==="card",opening=config.opening===undefined?undefined:sourceMoney(config.opening,m.currency,config.grouping),closing=config.closing===undefined?undefined:sourceMoney(config.closing,m.currency,config.grouping);
 let runningMismatch=0,runningMissing=0;
 if(config.balance!==undefined){
  // Source locator order, not upload order. For newest-first statements reverse both page and row.
  const order=config.order==="oldest-first"?"ASC":"DESC";
  const direction=card?-1:1;
  const running=await db.prepare(`WITH ordered AS (SELECT n.balance_minor AS balance,n.amount_minor AS amount,lag(n.balance_minor) OVER(ORDER BY coalesce(json_extract(r.locator_json,'$.page'),0) ${order},coalesce(json_extract(r.locator_json,'$.row'),json_extract(r.locator_json,'$.record')) ${order}) AS prev,row_number() OVER(ORDER BY coalesce(json_extract(r.locator_json,'$.page'),0) ${order},coalesce(json_extract(r.locator_json,'$.row'),json_extract(r.locator_json,'$.record')) ${order}) AS rn FROM normalized_rows n JOIN raw_transactions r ON r.workspace_id=n.workspace_id AND r.id=n.raw_id WHERE n.workspace_id=? AND n.document_id=? AND n.version=? AND n.disposition='candidate') SELECT coalesce(sum(CASE WHEN balance IS NULL THEN 1 ELSE 0 END),0) AS missing,coalesce(sum(CASE WHEN rn>1 AND balance<>prev+amount*${direction} THEN 1 WHEN rn=1 AND ? IS NOT NULL AND balance<>?+amount*${direction} THEN 1 WHEN rn=? AND ? IS NOT NULL AND balance<>? THEN 1 ELSE 0 END),0) AS mismatch FROM ordered`).bind(W,id,m.version,opening===undefined?null:Number(opening),opening===undefined?null:Number(opening),stats.candidates,closing===undefined?null:Number(closing),closing===undefined?null:Number(closing)).first<{missing:number;mismatch:number}>();
  runningMismatch=running?.mismatch??0;runningMissing=(running?.missing??0)+(stats.candidates<2&&opening===undefined?1:0);
 }
 const check=balanceStatus({invalid:stats.invalid,count:stats.candidates,sum:BigInt(stats.net),opening,closing,card,runningMismatch,runningMissing,runningRequested:config.balance!==undefined});
 const result={...check,total:stats.total,invalid:stats.invalid,candidates:stats.candidates,net:formatMinor(BigInt(stats.net),m.currency),currency:m.currency,runningMismatch,opening:opening===undefined?null:formatMinor(opening,m.currency),closing:closing===undefined?null:formatMinor(closing,m.currency),calculatedClosing:opening===undefined?null:formatMinor(opening+(card?-BigInt(stats.net):BigInt(stats.net)),m.currency)};
 try{await db.prepare("UPDATE document_mappings SET state='ready',balance_status=?,balance_json=? WHERE workspace_id=? AND document_id=? AND version=? AND state='normalizing'").bind(check.status,JSON.stringify(result),W,id,m.version).run()}catch{return c.json({code:"NORMALIZATION_CONFLICT"},409)}
 return c.json({done:true,balance:result});
});
app.get("/documents/:id/normalized",async c=>{const W=c.get("workspaceId");
 const db=c.env.DB,id=c.req.param("id"),m=await mapping(db,W,id);if(!m)return c.json({code:"MAPPING_REQUIRED"},409);
 const offset=Number(c.req.query("offset")??0);if(!Number.isInteger(offset)||offset<0||offset>10000)return c.json({code:"INVALID_OFFSET"},422);
 const rows=await db.prepare("SELECT n.raw_id,n.disposition,n.transaction_date,n.description,n.amount_minor,n.reference_number,n.balance_minor,n.reason,r.locator_json,r.raw_json,CASE WHEN t.review_status='approved' THEN s.transaction_id ELSE NULL END AS transaction_id,CASE WHEN s.link_reason='reconciled duplicate' THEN 'reconciled duplicate' WHEN t.review_status='pending' AND l.type='reversal' THEN 'pending reversal' ELSE t.type END AS approved_type FROM normalized_rows n JOIN raw_transactions r ON r.workspace_id=n.workspace_id AND r.id=n.raw_id LEFT JOIN ledger_approvals l ON l.workspace_id=n.workspace_id AND l.raw_id=n.raw_id LEFT JOIN transaction_sources s ON s.workspace_id=n.workspace_id AND s.raw_id=n.raw_id LEFT JOIN transactions t ON t.workspace_id=s.workspace_id AND t.id=s.transaction_id WHERE n.workspace_id=? AND n.document_id=? AND n.version=? ORDER BY r.rowid LIMIT 25 OFFSET ?").bind(W,id,m.version,offset).all<{raw_id:string;disposition:string;transaction_date:string|null;description:string|null;amount_minor:number|null;balance_minor:number|null;reference_number:string|null;reason:string|null;locator_json:string;raw_json:string;transaction_id:string|null;approved_type:string|null}>();
 const balance=m.balance_json?JSON.parse(m.balance_json):null;
 // Read-only diagnostics also work for mappings saved before this release.
 if(balance&&["mismatch","incomplete"].includes(balance.status)){
  const config=JSON.parse(m.config_json) as MappingConfig;
  if(config.balance!==undefined){
   const order=config.order==="oldest-first"?"ASC":"DESC",sign=m.type==="card"?-1:1;
   const opening=config.opening===undefined?null:toD1Amount(sourceMoney(config.opening,m.currency,config.grouping)),closing=config.closing===undefined?null:toD1Amount(sourceMoney(config.closing,m.currency,config.grouping));
   const failures=await db.prepare(`WITH ordered AS (SELECT r.locator_json,n.balance_minor AS actual,n.amount_minor AS amount,lag(n.balance_minor) OVER(ORDER BY coalesce(json_extract(r.locator_json,'$.page'),0) ${order},coalesce(json_extract(r.locator_json,'$.row'),json_extract(r.locator_json,'$.record')) ${order}) AS prev,row_number() OVER(ORDER BY coalesce(json_extract(r.locator_json,'$.page'),0) ${order},coalesce(json_extract(r.locator_json,'$.row'),json_extract(r.locator_json,'$.record')) ${order}) AS rn,count(*) OVER() AS total FROM normalized_rows n JOIN raw_transactions r ON r.workspace_id=n.workspace_id AND r.id=n.raw_id WHERE n.workspace_id=? AND n.document_id=? AND n.version=? AND n.disposition='candidate'), expected AS (SELECT *,CASE WHEN rn=1 THEN ?+amount*${sign} ELSE prev+amount*${sign} END AS wanted FROM ordered), problems AS (SELECT locator_json,actual,wanted AS expected,rn,'Running balance' AS reason FROM expected WHERE actual IS NULL OR (wanted IS NOT NULL AND actual<>wanted) UNION ALL SELECT locator_json,actual,? AS expected,rn,'Closing balance' AS reason FROM expected WHERE rn=total AND ? IS NOT NULL AND actual<>?) SELECT *,count(*) OVER() AS failure_count FROM problems ORDER BY rn LIMIT 25`).bind(W,id,m.version,opening,closing,closing,closing).all<{locator_json:string;actual:number|null;expected:number|null;reason:string;failure_count:number}>();
   balance.diagnosticCount=failures.results[0]?.failure_count??0;
   balance.diagnostics=failures.results.map(r=>({locator:JSON.parse(r.locator_json),actual:r.actual===null?null:formatMinor(BigInt(r.actual),m.currency),expected:r.expected===null?null:formatMinor(BigInt(r.expected),m.currency),reason:r.reason}));
  }
 }
 return c.json({version:m.version,state:m.state,currency:m.currency,balance,rows:rows.results.map(r=>({rawId:r.raw_id,disposition:r.disposition,date:r.transaction_date,description:r.description,amount:r.amount_minor===null?null:formatMinor(BigInt(r.amount_minor),m.currency),balance:r.balance_minor===null?null:formatMinor(BigInt(r.balance_minor),m.currency),reference:r.reference_number,reason:r.reason,locator:JSON.parse(r.locator_json),source:JSON.parse(r.raw_json),transactionId:r.transaction_id,approvedType:r.approved_type})),next:rows.results.length===25?offset+25:null});
});
app.post("/documents/:id/approve",async c=>{const W=c.get("workspaceId");
 let p;try{p=z.object({version:z.number().int().positive(),rawId:z.uuid(),type:approvalTypeSchema,reason:z.string().trim().min(3).max(300)}).strict().parse(await json(c.req.raw))}catch{return c.json({code:"INVALID_APPROVAL"},422)}
 const id=c.req.param("id"),db=c.env.DB;
 const existing=()=>db.prepare("SELECT document_id,version,transaction_id,type,reason FROM ledger_approvals WHERE workspace_id=? AND raw_id=?").bind(W,p.rawId).first<{document_id:string;version:number;transaction_id:string;type:string;reason:string}>();
 const replay=async()=>{const prev=await existing();if(!prev)return null;return prev.document_id===id&&prev.version===p.version&&prev.type===p.type&&prev.reason===p.reason?{transactionId:prev.transaction_id,replayed:true}:false};
 const prev=await replay();if(prev===false)return c.json({code:"APPROVAL_CONFLICT"},409);if(prev)return c.json(prev);
 const m=await mapping(db,W,id);
 if(!m||m.version!==p.version||m.state!=="ready"||!["passed","unavailable"].includes(m.balance_status??""))return c.json({code:"BALANCE_OR_MAPPING_BLOCKED"},409);
 const n=await db.prepare("SELECT transaction_date,description,amount_minor,reference_number FROM normalized_rows WHERE workspace_id=? AND document_id=? AND version=? AND raw_id=? AND disposition='candidate'").bind(W,id,p.version,p.rawId).first<{transaction_date:string;description:string;amount_minor:number;reference_number:string|null}>();
 if(!n)return c.json({code:"ROW_NOT_APPROVABLE"},422);
 if(!transactionCandidateSchema.safeParse({accountId:m.account_id,transactionDate:n.transaction_date,description:n.description,amount:formatMinor(BigInt(n.amount_minor),m.currency),currency:m.currency,type:p.type,paymentMethod:"unknown",reference:n.reference_number}).success)return c.json({code:"TYPE_DIRECTION_MISMATCH"},422);
 const tid=crypto.randomUUID();
 try{await db.prepare("INSERT INTO ledger_approvals(workspace_id,document_id,version,raw_id,transaction_id,type,reason) VALUES(?,?,?,?,?,?,?)").bind(W,id,p.version,p.rawId,tid,p.type,p.reason).run()}catch{
  const repeated=await replay();if(repeated)return c.json(repeated);
  return c.json({code:"APPROVAL_BLOCKED",message:"Possible overlapping transaction, stale mapping or ledger limit. Review required."},409)
 }
 return c.json({transactionId:tid,replayed:false},201);
});
app.get("/transactions",async c=>{const W=c.get("workspaceId");
 const offset=Number(c.req.query("offset")??0);if(!Number.isInteger(offset)||offset<0||offset>10000)return c.json({code:"INVALID_OFFSET"},422);
 const r=await c.env.DB.prepare("SELECT t.id,t.transaction_date,t.description,t.amount_minor,t.currency,t.type,a.name AS account_name FROM transactions t JOIN accounts a ON a.workspace_id=t.workspace_id AND a.id=t.account_id WHERE t.workspace_id=? AND t.review_status='approved' AND t.superseded_by IS NULL ORDER BY t.transaction_date DESC,t.id DESC LIMIT 50 OFFSET ?").bind(W,offset).all<{id:string;transaction_date:string;description:string;amount_minor:number;currency:string;type:string;account_name:string}>();
 return c.json({transactions:r.results.map(({amount_minor,...t})=>({...t,amount:formatMinor(BigInt(amount_minor),t.currency)})),next:r.results.length===50?offset+50:null});
});
export default app;
