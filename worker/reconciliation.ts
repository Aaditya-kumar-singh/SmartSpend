import type {ScopedEnv} from "./auth";
import {Hono} from "hono";
import {z} from "zod";
import {formatMinor,parseMinor,toD1Amount} from "../shared/money";
type Env={DB:D1Database;APP_MODE?:string};
const app=new Hono<ScopedEnv>();
const reason=z.string().trim().min(3).max(300);
const kind=z.enum(["internal_transfer","card_payment","purchase_refund","gateway_settlement"]);
type Tx={id:string;revision:number;account_id:string;account_name:string;account_type:string;transaction_date:string;description:string;currency:string;amount_minor:number;type:string;reference_number:string|null;remaining_minor:number};
const selectTx="SELECT t.id,t.revision,t.account_id,a.name AS account_name,a.type AS account_type,t.transaction_date,t.description,t.currency,t.amount_minor,t.type,t.reference_number,abs(t.amount_minor)-coalesce((SELECT sum(allocated_minor) FROM reconciliation_links l WHERE l.workspace_id=t.workspace_id AND l.state='confirmed' AND (l.left_id=t.id OR l.right_id=t.id)),0)-coalesce((SELECT sum(abs(v.amount_minor)) FROM reversal_decisions x JOIN transactions v ON v.workspace_id=x.workspace_id AND v.id=x.reversal_id WHERE x.workspace_id=t.workspace_id AND x.original_id=t.id AND x.state='confirmed'),0) AS remaining_minor FROM transactions t JOIN accounts a ON a.workspace_id=t.workspace_id AND a.id=t.account_id";
const show=(t:Tx)=>({...t,amount:formatMinor(BigInt(t.amount_minor),t.currency),remaining:formatMinor(BigInt(t.remaining_minor),t.currency)});
async function json(req:Request):Promise<unknown>{
 if(!req.headers.get("content-type")?.startsWith("application/json"))throw Error("JSON required");
 const reader=req.body?.getReader();if(!reader)throw Error("Body required");const buf=new Uint8Array(4096);let offset=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>buf.length){await reader.cancel();throw Error("Body limit")}buf.set(value,offset);offset+=value.length}}finally{reader.releaseLock()}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buf.subarray(0,offset)));
}
app.use("*",async(c,next)=>{if(!["GET","HEAD"].includes(c.req.method)){const origin=c.req.header("Origin");if(c.req.header("X-SmartSpend-Request")!=="1"||(origin&&origin!==new URL(c.req.url).origin))return c.json({code:"INVALID_ORIGIN"},403)}await next()});
app.get("/overlaps/:document/:raw",async c=>{const W=c.get("workspaceId");
 const db=c.env.DB,doc=c.req.param("document"),raw=c.req.param("raw");
 const row=await db.prepare("SELECT n.*,m.account_id,a.currency FROM normalized_rows n JOIN document_mappings m ON m.workspace_id=n.workspace_id AND m.document_id=n.document_id AND m.version=n.version JOIN accounts a ON a.workspace_id=m.workspace_id AND a.id=m.account_id WHERE n.workspace_id=? AND n.document_id=? AND n.raw_id=? AND n.version=(SELECT max(version) FROM document_mappings WHERE workspace_id=n.workspace_id AND document_id=n.document_id) AND n.disposition='candidate' AND m.state='ready'").bind(W,doc,raw).first<{version:number;account_id:string;currency:string;amount_minor:number;transaction_date:string;description:string;reference_number:string|null}>();
 if(!row)return c.json({code:"ROW_NOT_FOUND"},404);
 const tx=await db.prepare(selectTx+" WHERE t.workspace_id=? AND t.account_id=? AND t.currency=? AND t.amount_minor=? AND t.transaction_date BETWEEN date(?,'-3 days') AND date(?,'+3 days') AND t.review_status='approved' AND t.superseded_by IS NULL AND EXISTS(SELECT 1 FROM transaction_sources s JOIN raw_transactions r ON r.workspace_id=s.workspace_id AND r.id=s.raw_id WHERE s.workspace_id=t.workspace_id AND s.transaction_id=t.id AND r.document_id<>?) ORDER BY t.transaction_date,t.id LIMIT 21").bind(W,row.account_id,row.currency,row.amount_minor,row.transaction_date,row.transaction_date,doc).all<Tx>();
 const decisions=await db.prepare("SELECT id,transaction_id,transaction_revision,decision,state,reason FROM overlap_decisions WHERE workspace_id=? AND raw_id=? AND version=? ORDER BY created_at DESC,id DESC LIMIT 50").bind(W,raw,row.version).all();
 return c.json({version:row.version,source:{...row,amount:formatMinor(BigInt(row.amount_minor),row.currency)},matches:tx.results.slice(0,20).map(t=>({...show(t),referenceConflict:!!(row.reference_number&&t.reference_number&&row.reference_number!==t.reference_number)})),truncated:tx.results.length>20,decisions:decisions.results});
});
app.post("/overlaps",async c=>{const W=c.get("workspaceId");
 let p;try{p=z.object({id:z.uuid(),documentId:z.uuid(),version:z.number().int().positive(),rawId:z.uuid(),transactionId:z.uuid(),transactionRevision:z.number().int().positive(),decision:z.enum(["duplicate","distinct"]),reason}).strict().parse(await json(c.req.raw))}catch{return c.json({code:"INVALID_DECISION"},422)}
 const db=c.env.DB;
 const existing=()=>db.prepare("SELECT * FROM overlap_decisions WHERE workspace_id=? AND id=?").bind(W,p.id).first<{document_id:string;version:number;raw_id:string;transaction_id:string;transaction_revision:number;decision:string;reason:string;state:string}>();
 const replay=(r:Awaited<ReturnType<typeof existing>>)=>r&&r.document_id===p.documentId&&r.version===p.version&&r.raw_id===p.rawId&&r.transaction_id===p.transactionId&&r.transaction_revision===p.transactionRevision&&r.decision===p.decision&&r.reason===p.reason;
 try{const old=await existing();if(old)return replay(old)?c.json({id:p.id,state:old.state,replayed:true}):c.json({code:"DECISION_CONFLICT"},409);
 await db.prepare("INSERT INTO overlap_decisions(workspace_id,id,document_id,version,raw_id,transaction_id,transaction_revision,decision,reason) VALUES(?,?,?,?,?,?,?,?,?)").bind(W,p.id,p.documentId,p.version,p.rawId,p.transactionId,p.transactionRevision,p.decision,p.reason).run()
 }catch{const old=await existing();if(replay(old))return c.json({id:p.id,state:old!.state,replayed:true});return c.json({code:"OVERLAP_BLOCKED",message:"Evidence changed, conflicting reference, or source already linked. Refresh and review."},409)}
 return c.json({id:p.id,state:"confirmed"},201);
});
app.get("/transactions/:id/evidence",async c=>{const W=c.get("workspaceId");
 const r=await c.env.DB.prepare("SELECT d.filename,r.locator_json,r.raw_json,s.link_reason FROM transaction_sources s JOIN raw_transactions r ON r.workspace_id=s.workspace_id AND r.id=s.raw_id JOIN documents d ON d.workspace_id=r.workspace_id AND d.id=r.document_id WHERE s.workspace_id=? AND s.transaction_id=? ORDER BY d.filename,r.locator_key LIMIT 21").bind(W,c.req.param("id")).all<{filename:string;locator_json:string;raw_json:string;link_reason:string}>();
 return c.json({sources:r.results.slice(0,20).map(x=>({filename:x.filename,locator:JSON.parse(x.locator_json),raw:JSON.parse(x.raw_json),linkReason:x.link_reason})),truncated:r.results.length>20});
});
app.get("/anchors",async c=>{const W=c.get("workspaceId");
 const offset=Number(c.req.query("offset")??0);if(!Number.isInteger(offset)||offset<0||offset>10000)return c.json({code:"INVALID_OFFSET"},422);
 const r=await c.env.DB.prepare(selectTx+" WHERE t.workspace_id=? AND t.review_status='approved' AND t.superseded_by IS NULL AND t.amount_minor<0 AND t.type IN ('purchase','internal_transfer','card_payment','gateway_settlement') ORDER BY t.transaction_date DESC,t.id LIMIT 21 OFFSET ?").bind(W,offset).all<Tx>();
 return c.json({transactions:r.results.slice(0,20).map(show),next:r.results.length>20?offset+20:null});
});
app.get("/candidates/:id",async c=>{const W=c.get("workspaceId");
 const db=c.env.DB,id=c.req.param("id");
 const l=await db.prepare(selectTx+" WHERE t.workspace_id=? AND t.id=? AND t.review_status='approved' AND t.superseded_by IS NULL").bind(W,id).first<Tx>();
 if(!l||l.amount_minor>=0||!["purchase","internal_transfer","card_payment","gateway_settlement"].includes(l.type))return c.json({code:"ANCHOR_INVALID"},422);
 const refund=l.type==="purchase";
 const r=await db.prepare(selectTx+" WHERE t.workspace_id=? AND t.review_status='approved' AND t.superseded_by IS NULL AND t.amount_minor>0 AND t.currency=? AND t.type=? AND "+(refund?"t.account_id=? AND t.transaction_date BETWEEN ? AND date(?,'+90 days')":"t.account_id<>? AND t.amount_minor=? AND t.transaction_date BETWEEN date(?,'-5 days') AND date(?,'+5 days') AND a.owner_confirmed=1")+(l.type==="card_payment"?" AND a.type='card'":l.type==="gateway_settlement"?" AND a.type='bank'":l.type==="internal_transfer"?" AND a.type NOT IN ('card','gateway')":"")+" ORDER BY t.transaction_date,t.id LIMIT 21").bind(...(refund?[W,l.currency,"purchase_refund",l.account_id,l.transaction_date,l.transaction_date]:[W,l.currency,l.type,l.account_id,-l.amount_minor,l.transaction_date,l.transaction_date])).all<Tx>();
 return c.json({anchor:show(l),kind:refund?"purchase_refund":l.type,matches:r.results.slice(0,20).map(show),truncated:r.results.length>20});
});
app.post("/links",async c=>{const W=c.get("workspaceId");
 let p;try{p=z.object({id:z.uuid(),kind,leftId:z.uuid(),rightId:z.uuid(),leftRevision:z.number().int().positive(),rightRevision:z.number().int().positive(),amount:z.string().max(32),reason}).strict().parse(await json(c.req.raw))}catch{return c.json({code:"INVALID_LINK"},422)}
 const db=c.env.DB;
 const l=await db.prepare("SELECT currency FROM transactions WHERE workspace_id=? AND id=?").bind(W,p.leftId).first<{currency:string}>();if(!l)return c.json({code:"NOT_FOUND"},404);
 let allocated:number;try{allocated=toD1Amount(parseMinor(p.amount,l.currency));if(allocated<=0)throw Error("positive allocation required")}catch{return c.json({code:"INVALID_ALLOCATION"},422)}
 const existing=()=>db.prepare("SELECT * FROM reconciliation_links WHERE workspace_id=? AND id=?").bind(W,p.id).first<{kind:string;left_id:string;right_id:string;left_revision:number;right_revision:number;allocated_minor:number;reason:string;state:string}>();
 const replay=(r:Awaited<ReturnType<typeof existing>>)=>r&&r.kind===p.kind&&r.left_id===p.leftId&&r.right_id===p.rightId&&r.left_revision===p.leftRevision&&r.right_revision===p.rightRevision&&r.allocated_minor===allocated&&r.reason===p.reason;
 try{const old=await existing();if(old)return replay(old)?c.json({id:p.id,state:old.state,replayed:true}):c.json({code:"LINK_CONFLICT"},409);
 await db.prepare("INSERT INTO reconciliation_links(workspace_id,id,kind,left_id,right_id,left_revision,right_revision,allocated_minor,reason) VALUES(?,?,?,?,?,?,?,?,?)").bind(W,p.id,p.kind,p.leftId,p.rightId,p.leftRevision,p.rightRevision,allocated,p.reason).run()
 }catch{const old=await existing();if(replay(old))return c.json({id:p.id,state:old!.state,replayed:true});return c.json({code:"LINK_BLOCKED",message:"Incompatible, stale or already allocated evidence."},409)}
 return c.json({id:p.id,state:"confirmed"},201);
});
app.get("/history",async c=>{const W=c.get("workspaceId");
 const [o,l]=await c.env.DB.batch([c.env.DB.prepare("SELECT o.id,o.decision AS kind,o.state,o.reason,o.undo_reason,d.filename,t.description,t.currency,t.amount_minor FROM overlap_decisions o JOIN documents d ON d.workspace_id=o.workspace_id AND d.id=o.document_id JOIN transactions t ON t.workspace_id=o.workspace_id AND t.id=o.transaction_id WHERE o.workspace_id=? ORDER BY o.created_at DESC,o.id DESC LIMIT 51").bind(W),c.env.DB.prepare("SELECT l.id,l.kind,l.state,l.reason,l.undo_reason,t.description,r.description AS counterpart,t.currency,l.allocated_minor AS amount_minor FROM reconciliation_links l JOIN transactions t ON t.workspace_id=l.workspace_id AND t.id=l.left_id JOIN transactions r ON r.workspace_id=l.workspace_id AND r.id=l.right_id WHERE l.workspace_id=? ORDER BY l.created_at DESC,l.id DESC LIMIT 51").bind(W)]);
 const serialize=(rows:unknown[])=>rows.slice(0,50).map(x=>{const r=x as {amount_minor:number;currency:string};return {...r,amount:formatMinor(BigInt(r.amount_minor),r.currency)}});
 return c.json({overlaps:serialize(o!.results),links:serialize(l!.results),truncated:o!.results.length>50||l!.results.length>50});
});
app.post("/:scope/:id/undo",async c=>{const W=c.get("workspaceId");
 const scope=c.req.param("scope"),id=c.req.param("id");if(!["overlaps","links","reversals","gateway-batches"].includes(scope))return c.json({code:"NOT_FOUND"},404);
 let p;try{p=z.object({reason}).strict().parse(await json(c.req.raw))}catch{return c.json({code:"INVALID_REASON"},422)}
 const table=scope==="overlaps"?"overlap_decisions":scope==="links"?"reconciliation_links":scope==="reversals"?"reversal_decisions":"gateway_batches",db=c.env.DB;
 const get=()=>db.prepare("SELECT state,undo_reason FROM "+table+" WHERE workspace_id=? AND id=?").bind(W,id).first<{state:string;undo_reason:string|null}>();
 const old=await get();if(!old)return c.json({code:"NOT_FOUND"},404);
 if(old.state==="reversed")return old.undo_reason===p.reason?c.json({id,state:"reversed",replayed:true}):c.json({code:"UNDO_CONFLICT"},409);
 try{await db.prepare("UPDATE "+table+" SET state='reversed',undo_reason=? WHERE workspace_id=? AND id=? AND state='confirmed'").bind(p.reason,W,id).run()}catch{return c.json({code:"UNDO_BLOCKED",message:"Decision has dependent approvals or changed state."},409)}
 const after=await get();return after?.undo_reason===p.reason?c.json({id,state:"reversed"}):c.json({code:"UNDO_CONFLICT"},409);
});
// Minimal reconciliation totals, not the final dashboard. Separate currencies and merchant flows.
app.get("/totals",async c=>{const W=c.get("workspaceId");
 const rows=await c.env.DB.prepare("SELECT currency,sum(gross_expense_minor) gross,sum(refund_minor) refunds,sum(expense_reversal_minor) expense_reversals,sum(income_minor) income,sum(income_reversal_minor) income_reversals,sum(CASE WHEN type='gateway_sale' THEN amount_minor WHEN type='gateway_refund' THEN amount_minor ELSE 0 END) merchant_income,sum(CASE WHEN type='gateway_fee' THEN -amount_minor ELSE 0 END) merchant_fees,sum(CASE WHEN type IN ('card_payment','internal_transfer','gateway_settlement') THEN 1 ELSE 0 END) neutral_legs,sum(CASE WHEN type='cash_withdrawal' THEN -amount_minor ELSE 0 END) cash_outflow,count(*) AS count FROM ledger_metric_rows WHERE workspace_id=? GROUP BY currency ORDER BY currency").bind(W).all<{currency:string;gross:number;refunds:number;expense_reversals:number;income:number;income_reversals:number;merchant_income:number;merchant_fees:number;neutral_legs:number;cash_outflow:number;count:number}>();
 return c.json({currencies:rows.results.map(r=>{const f=(n:number)=>formatMinor(BigInt(n),r.currency);return {currency:r.currency,grossExpense:f(r.gross),refunds:f(r.refunds),expenseReversals:f(r.expense_reversals),netExpense:f(r.gross-r.refunds-r.expense_reversals),income:f(r.income),incomeReversals:f(r.income_reversals),merchantIncome:f(r.merchant_income),merchantFees:f(r.merchant_fees),cashOutflow:f(r.cash_outflow),neutralLegs:r.neutral_legs,count:r.count}})});
});
// A reversal row is approved only in the same atomic command that links its original.
app.get("/reversals/:document/:raw",async c=>{const W=c.get("workspaceId");
 const db=c.env.DB,doc=c.req.param("document"),raw=c.req.param("raw");
 const n=await db.prepare("SELECT n.version,n.transaction_date,n.description,n.amount_minor,m.account_id,a.currency FROM normalized_rows n JOIN document_mappings m ON m.workspace_id=n.workspace_id AND m.document_id=n.document_id AND m.version=n.version JOIN accounts a ON a.workspace_id=m.workspace_id AND a.id=m.account_id WHERE n.workspace_id=? AND n.document_id=? AND n.raw_id=? AND n.version=(SELECT max(version) FROM document_mappings WHERE workspace_id=n.workspace_id AND document_id=n.document_id) AND n.disposition='candidate' AND m.state='ready'").bind(W,doc,raw).first<{version:number;transaction_date:string;description:string;amount_minor:number;account_id:string;currency:string}>();
 if(!n)return c.json({code:"ROW_NOT_FOUND"},404);
 const results=await db.prepare(selectTx+" WHERE t.workspace_id=? AND t.account_id=? AND t.currency=? AND t.review_status='approved' AND t.superseded_by IS NULL AND t.type IN ('purchase','fee','interest_charge','income','interest_income') AND "+(n.amount_minor>0?"t.amount_minor<0":"t.amount_minor>0")+" AND abs(t.amount_minor)>=? AND t.transaction_date BETWEEN date(?,'-90 days') AND ? ORDER BY t.transaction_date DESC,t.id LIMIT 21").bind(W,n.account_id,n.currency,Math.abs(n.amount_minor),n.transaction_date,n.transaction_date).all<Tx>();
 return c.json({version:n.version,source:{...n,amount:formatMinor(BigInt(n.amount_minor),n.currency)},matches:results.results.slice(0,20).map(show),truncated:results.results.length>20});
});
app.post("/reversals",async c=>{const W=c.get("workspaceId");
 let p;try{p=z.object({id:z.uuid(),documentId:z.uuid(),rawId:z.uuid(),version:z.number().int().positive(),originalId:z.uuid(),originalRevision:z.number().int().positive(),reason}).strict().parse(await json(c.req.raw))}catch{return c.json({code:"INVALID_REVERSAL"},422)}
 const db=c.env.DB;
 const get=()=>db.prepare("SELECT * FROM reversal_decisions WHERE workspace_id=? AND id=?").bind(W,p.id).first<{document_id:string;raw_id:string;version:number;original_id:string;original_revision:number;reason:string;state:string;reversal_id:string}>();
 const replay=(x:Awaited<ReturnType<typeof get>>)=>x&&x.document_id===p.documentId&&x.raw_id===p.rawId&&x.version===p.version&&x.original_id===p.originalId&&x.original_revision===p.originalRevision&&x.reason===p.reason;
 try{
 const old=await get();if(old)return replay(old)?c.json({id:p.id,state:old.state,transactionId:old.reversal_id,replayed:true}):c.json({code:"REVERSAL_CONFLICT"},409);
 const prior=await db.prepare("SELECT transaction_id FROM ledger_approvals WHERE workspace_id=? AND raw_id=? AND type='reversal'").bind(W,p.rawId).first<{transaction_id:string}>();
 const id=prior?.transaction_id??crypto.randomUUID();
 await db.prepare("INSERT INTO reversal_decisions(workspace_id,id,document_id,version,raw_id,original_id,original_revision,reversal_id,reason) VALUES(?,?,?,?,?,?,?,?,?)").bind(W,p.id,p.documentId,p.version,p.rawId,p.originalId,p.originalRevision,id,p.reason).run();
 return c.json({id:p.id,state:"confirmed",transactionId:id},201)
 }catch{const old=await get();if(replay(old))return c.json({id:p.id,state:old!.state,transactionId:old!.reversal_id,replayed:true});return c.json({code:"REVERSAL_BLOCKED",message:"Original evidence, balance, overlap or remaining allocation did not pass validation."},409)}
});
app.get("/gateway-payouts",async c=>{const W=c.get("workspaceId");
 const r=await c.env.DB.prepare("SELECT l.id,t.description,t.reference_number,t.currency,l.allocated_minor FROM reconciliation_links l JOIN transactions t ON t.workspace_id=l.workspace_id AND t.id=l.left_id WHERE l.workspace_id=? AND l.kind='gateway_settlement' AND l.state='confirmed' AND NOT EXISTS(SELECT 1 FROM gateway_batches b WHERE b.workspace_id=l.workspace_id AND b.payout_link_id=l.id AND b.state='confirmed') ORDER BY t.transaction_date DESC,l.id LIMIT 21").bind(W).all<{id:string;description:string;reference_number:string|null;currency:string;allocated_minor:number}>();
 return c.json({payouts:r.results.slice(0,20).map(x=>({...x,amount:formatMinor(BigInt(x.allocated_minor),x.currency)})),truncated:r.results.length>20})
});
app.get("/gateway-payouts/:id/components",async c=>{const W=c.get("workspaceId");
 const db=c.env.DB,l=await db.prepare("SELECT p.account_id,p.currency,p.reference_number,p.transaction_date,l.allocated_minor FROM reconciliation_links l JOIN transactions p ON p.workspace_id=l.workspace_id AND p.id=l.left_id WHERE l.workspace_id=? AND l.id=? AND l.kind='gateway_settlement' AND l.state='confirmed'").bind(W,c.req.param("id")).first<{account_id:string;currency:string;reference_number:string|null;transaction_date:string;allocated_minor:number}>();
 if(!l||!l.reference_number)return c.json({code:"SETTLEMENT_REFERENCE_REQUIRED"},422);
 const results=await db.prepare(selectTx+" WHERE t.workspace_id=? AND t.account_id=? AND t.currency=? AND t.reference_number=? AND t.transaction_date BETWEEN date(?,'-90 days') AND ? AND t.type IN ('gateway_sale','gateway_refund','gateway_fee') AND t.review_status='approved' AND t.superseded_by IS NULL AND NOT EXISTS(SELECT 1 FROM gateway_batch_members b WHERE b.workspace_id=t.workspace_id AND b.transaction_id=t.id AND b.active=1) ORDER BY t.transaction_date,t.id LIMIT 21").bind(W,l.account_id,l.currency,l.reference_number,l.transaction_date,l.transaction_date).all<Tx>();
 return c.json({amount:formatMinor(BigInt(l.allocated_minor),l.currency),currency:l.currency,components:results.results.slice(0,20).map(show),truncated:results.results.length>20});
});
app.post("/gateway-batches",async c=>{const W=c.get("workspaceId");
 let p;try{p=z.object({id:z.uuid(),payoutLinkId:z.uuid(),componentIds:z.array(z.uuid()).min(1).max(20),reason}).strict().parse(await json(c.req.raw))}catch{return c.json({code:"INVALID_BATCH"},422)}
 const db=c.env.DB,ids=JSON.stringify([...p.componentIds].sort());
 const get=()=>db.prepare("SELECT payout_link_id,component_ids,reason,state FROM gateway_batches WHERE workspace_id=? AND id=?").bind(W,p.id).first<{payout_link_id:string;component_ids:string;reason:string;state:string}>();
 const replay=(x:Awaited<ReturnType<typeof get>>)=>x&&x.payout_link_id===p.payoutLinkId&&x.component_ids===ids&&x.reason===p.reason;
 try{const old=await get();if(old)return replay(old)?c.json({id:p.id,state:old.state,replayed:true}):c.json({code:"BATCH_CONFLICT"},409);
 await db.prepare("INSERT INTO gateway_batches(workspace_id,id,payout_link_id,component_ids,reason) VALUES(?,?,?,?,?)").bind(W,p.id,p.payoutLinkId,ids,p.reason).run()
 }catch{const old=await get();if(replay(old))return c.json({id:p.id,state:old!.state,replayed:true});return c.json({code:"BATCH_BLOCKED",message:"Components must match the payout reference and sum exactly; no component can be reused."},409)}
 return c.json({id:p.id,state:"confirmed"},201)
});
app.get("/extended-history",async c=>{const W=c.get("workspaceId");
 const [r,g]=await c.env.DB.batch([c.env.DB.prepare("SELECT d.id,'reversal' AS kind,d.state,d.reason,d.undo_reason,t.description,o.description AS counterpart,t.currency,t.amount_minor FROM reversal_decisions d JOIN transactions t ON t.workspace_id=d.workspace_id AND t.id=d.reversal_id JOIN transactions o ON o.workspace_id=d.workspace_id AND o.id=d.original_id WHERE d.workspace_id=? ORDER BY d.created_at DESC,d.id DESC LIMIT 51").bind(W),c.env.DB.prepare("SELECT b.id,'gateway batch' AS kind,b.state,b.reason,b.undo_reason,t.description,t.currency,l.allocated_minor AS amount_minor FROM gateway_batches b JOIN reconciliation_links l ON l.workspace_id=b.workspace_id AND l.id=b.payout_link_id JOIN transactions t ON t.workspace_id=l.workspace_id AND t.id=l.left_id WHERE b.workspace_id=? ORDER BY b.created_at DESC,b.id DESC LIMIT 51").bind(W)]);
 const serialize=(rows:unknown[])=>rows.slice(0,50).map(x=>{const t=x as {currency:string;amount_minor:number};return {...t,amount:formatMinor(BigInt(t.amount_minor),t.currency)}});
 return c.json({reversals:serialize(r!.results),gatewayBatches:serialize(g!.results),truncated:r!.results.length>50||g!.results.length>50});
});

export default app;
