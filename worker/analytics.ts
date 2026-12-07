import type {ScopedEnv} from "./auth";
import {Hono} from "hono";
import {z} from "zod";
import {currencySchema,transactionDateSchema,transactionTypeSchema} from "../shared/contracts";
import {formatMinor,currencyExponent} from "../shared/money";
import {literalCaseGlob} from "../shared/search";
const app=new Hono<ScopedEnv>();
const schema=z.object({currency:currencySchema.default("INR"),from:transactionDateSchema.optional(),to:transactionDateSchema.optional(),account:z.uuid().optional(),category:z.string().min(1).max(80).optional(),type:transactionTypeSchema.optional(),payment:z.string().min(1).max(64).optional(),q:z.string().trim().max(120).refine(v=>!v.includes("\u0000"),"Invalid search character").optional(),dimension:z.enum(["category","merchant","account","payment","month"]).default("category"),offset:z.coerce.number().int().min(0).max(10000).default(0),version:z.coerce.number().int().nonnegative().optional()}).strict().refine(f=>!f.from||!f.to||f.from<=f.to,"Invalid date range");
type Filter=z.infer<typeof schema>;
function scope(f:Filter,W:string){
 const where=["t.workspace_id=?","t.currency=?"],args:(string|number)[]=[W,f.currency];
 const add=(sql:string,v:string)=>{where.push(sql);args.push(v)};
 if(f.from)add("t.transaction_date>=?",f.from);if(f.to)add("t.transaction_date<=?",f.to);
 if(f.account)add("t.account_id=?",f.account);
 if(f.type)add("t.type=?",f.type);if(f.payment)add("t.payment_method=?",f.payment);
 const base="SELECT t.workspace_id,t.id,t.transaction_date,t.description,t.effective_description,t.amount_minor,t.currency,t.type,t.payment_method,t.account_id,t.reference_number,t.category_id,t.merchant_id,t.gross_expense_minor,t.refund_minor,t.expense_reversal_minor,t.income_minor FROM ledger_metric_rows t WHERE "+where.join(" AND ");
 // Expand allocations only after the indexed transaction scope. Category and
 // merchant predicates must remain after expansion because refunds inherit them.
 const after:string[]=[];
 if(f.category){after.push("t.report_category=?");args.push(f.category)}
 if(f.q){const pattern=literalCaseGlob(f.q);after.push("(t.description GLOB ? OR coalesce(t.effective_description,'') GLOB ? OR coalesce(m.name,'') GLOB ?)");args.push(pattern,pattern,pattern)}
 const cte=`WITH base AS (${base}), allocated AS (
 SELECT t.*,coalesce(CASE WHEN t.type='reversal' THEN o.category_id ELSE t.category_id END,'uncategorized') report_category,
 CASE WHEN t.type='reversal' THEN o.merchant_id ELSE t.merchant_id END report_merchant,
 t.gross_expense_minor gross,t.refund_minor refund,t.expense_reversal_minor reversal,t.income_minor income,
 CASE WHEN t.type IN ('gateway_sale','gateway_refund') THEN t.amount_minor ELSE 0 END merchant_income,
 CASE WHEN t.type='gateway_fee' THEN -t.amount_minor ELSE 0 END merchant_fee
 FROM base t LEFT JOIN reversal_decisions d ON d.workspace_id=t.workspace_id AND d.reversal_id=t.id AND d.state='confirmed'
 LEFT JOIN transactions o ON o.workspace_id=d.workspace_id AND o.id=d.original_id WHERE t.type<>'purchase_refund'
 UNION ALL
 SELECT t.*,coalesce(o.category_id,'uncategorized'),o.merchant_id,0,l.allocated_minor,0,0,0,0
 FROM base t JOIN reconciliation_links l ON l.workspace_id=t.workspace_id AND l.right_id=t.id AND l.state='confirmed' AND l.kind='purchase_refund'
 JOIN transactions o ON o.workspace_id=l.workspace_id AND o.id=l.left_id WHERE t.type='purchase_refund'
 UNION ALL
 SELECT t.*,coalesce(t.category_id,'uncategorized'),t.merchant_id,0,t.amount_minor-coalesce(sum(l.allocated_minor),0),0,0,0,0
 FROM base t LEFT JOIN reconciliation_links l ON l.workspace_id=t.workspace_id AND l.right_id=t.id AND l.kind='purchase_refund' AND l.state='confirmed'
 WHERE t.type='purchase_refund' GROUP BY t.workspace_id,t.id HAVING t.amount_minor>coalesce(sum(l.allocated_minor),0)
 ), scoped AS (
 SELECT t.id,t.transaction_date,t.description,t.effective_description,t.amount_minor,t.currency,t.type,t.payment_method,t.account_id,a.name account_name,a.masked_identifier,t.reference_number,t.report_category category_id,coalesce(c.name,'Uncategorized') category_name,coalesce(m.name,'Unknown merchant') merchant_name,t.gross,t.refund,t.reversal,t.income,t.merchant_income,t.merchant_fee
 FROM allocated t JOIN accounts a ON a.workspace_id=t.workspace_id AND a.id=t.account_id LEFT JOIN categories c ON c.workspace_id=t.workspace_id AND c.id=t.report_category LEFT JOIN merchants m ON m.workspace_id=t.workspace_id AND m.id=t.report_merchant ${after.length?"WHERE "+after.join(" AND "):""}) `;
 return {cte,args};
}
const sums="coalesce(sum(gross),0) gross,coalesce(sum(refund),0) refunds,coalesce(sum(reversal),0) reversals,coalesce(sum(gross-refund-reversal),0) net_expense,coalesce(sum(income),0) income,coalesce(sum(merchant_income),0) merchant_income,coalesce(sum(merchant_fee),0) merchant_fees,coalesce(sum(CASE WHEN type='cash_withdrawal' THEN -amount_minor ELSE 0 END),0) cash_outflow,count(DISTINCT id) count";
type Metrics={gross:number;refunds:number;reversals:number;net_expense:number;income:number;merchant_income:number;merchant_fees:number;cash_outflow:number;count:number};
function serialize<T extends Metrics>(r:T,currency:string){const {gross,refunds,reversals,net_expense,income,merchant_income,merchant_fees,cash_outflow,...rest}=r;const f=(n:number)=>formatMinor(BigInt(n),currency);return {...rest,gross:f(gross),refunds:f(refunds),reversals:f(reversals),netExpense:f(net_expense),income:f(income),merchantIncome:f(merchant_income),merchantFees:f(merchant_fees),cashOutflow:f(cash_outflow),surplus:f(income-net_expense)}}
// Pending source rows are not limited by the canonical ledger cap.
function pendingAmount(high:string,low:string,currency:string){
 const n=BigInt(high)*1000000n+BigInt(low),e=currencyExponent(currency);
 const digits=n.toString().padStart(e+1,"0");return e?digits.slice(0,-e)+"."+digits.slice(-e):digits;
}
const versionStmt=(db:D1Database,W:string)=>db.prepare("SELECT ledger_version AS version FROM workspace_usage WHERE workspace_id=?").bind(W);
function versionOf(r:D1Result){return (r.results[0] as {version:number}).version}
app.get("/options",async c=>{const W=c.get("workspaceId");
 const db=c.env.DB,[a,b,p,u]=await db.batch([db.prepare("SELECT id,name,masked_identifier,currency,type FROM accounts WHERE workspace_id=? ORDER BY name LIMIT 200").bind(W),db.prepare("SELECT id,name,archived FROM categories WHERE workspace_id=? ORDER BY name").bind(W),db.prepare("SELECT DISTINCT payment_method FROM transactions WHERE workspace_id=? ORDER BY payment_method LIMIT 100").bind(W),db.prepare("SELECT code FROM currencies ORDER BY code").bind()]);
 return c.json({accounts:a!.results,categories:b!.results,payments:p!.results.map(x=>(x as {payment_method:string}).payment_method),currencies:u!.results.map(x=>(x as {code:string}).code)})
});
app.get("/summary",async c=>{const W=c.get("workspaceId");
 const f=schema.safeParse(c.req.query());if(!f.success)return c.json({code:"INVALID_FILTERS"},422);
 const {cte,args}=scope(f.data,W),db=c.env.DB;
 const dim={category:"category_name",merchant:"merchant_name",account:"account_name",payment:"payment_method",month:"substr(transaction_date,1,7)"}[f.data.dimension];
 // Group by stable account/category identifiers even if labels collide.
 const key=f.data.dimension==="account"?"account_id":f.data.dimension==="category"?"category_id":dim;
 const [v,s,b,m,p,d]=await db.batch([
 versionStmt(db,W),
 db.prepare(cte+"SELECT "+sums+",count(DISTINCT CASE WHEN type IN ('card_payment','internal_transfer','gateway_settlement') THEN id END) AS neutral_legs, min(transaction_date) first_date,max(transaction_date) last_date FROM scoped").bind(...args),
 db.prepare(cte+"SELECT "+key+" AS key,"+dim+" AS label,"+sums+" FROM scoped GROUP BY "+key+","+dim+" ORDER BY abs(sum(gross-refund-reversal)) DESC,key LIMIT 101").bind(...args),
 db.prepare(cte+"SELECT substr(transaction_date,1,7) AS label,"+sums+" FROM scoped GROUP BY label ORDER BY label DESC LIMIT 121").bind(...args),
 db.prepare("SELECT count(CASE WHEN n.disposition='candidate' THEN 1 END) AS pending,CAST(coalesce(sum(CASE WHEN n.disposition='candidate' THEN abs(n.amount_minor)/1000000 ELSE 0 END),0) AS TEXT) AS pending_high,CAST(coalesce(sum(CASE WHEN n.disposition='candidate' THEN abs(n.amount_minor)%1000000 ELSE 0 END),0) AS TEXT) AS pending_low,count(CASE WHEN n.disposition='invalid' THEN 1 END) AS invalid FROM normalized_rows n JOIN document_mappings m ON m.workspace_id=n.workspace_id AND m.document_id=n.document_id AND m.version=n.version JOIN accounts a ON a.workspace_id=m.workspace_id AND a.id=m.account_id LEFT JOIN transaction_sources s ON s.workspace_id=n.workspace_id AND s.raw_id=n.raw_id LEFT JOIN transactions t ON t.workspace_id=s.workspace_id AND t.id=s.transaction_id WHERE n.workspace_id=? AND a.currency=? AND m.state='ready' AND m.version=(SELECT max(version) FROM document_mappings WHERE workspace_id=m.workspace_id AND document_id=m.document_id) AND (t.id IS NULL OR t.review_status<>'approved') AND n.disposition IN ('candidate','invalid')").bind(W,f.data.currency),
 db.prepare("SELECT count(*) AS documents FROM documents WHERE workspace_id=? AND status NOT IN ('preview_ready','partially_committed','committed')").bind(W)
 ]);
 const version=versionOf(v!);if(f.data.version!==undefined&&version!==f.data.version)return c.json({code:"STALE_SNAPSHOT"},409);
 const pRow=p!.results[0] as {pending:number;pending_high:string;pending_low:string;invalid:number};
 return c.json({version,currency:f.data.currency,summary:serialize(s!.results[0] as Metrics,f.data.currency),breakdown:b!.results.slice(0,100).map(r=>serialize(r as Metrics,f.data.currency)),breakdownTruncated:b!.results.length>100,months:m!.results.slice(0,120).reverse().map(r=>serialize(r as Metrics,f.data.currency)),monthsTruncated:m!.results.length>120,review:{pending:pRow.pending,pendingValue:pendingAmount(pRow.pending_high,pRow.pending_low,f.data.currency),invalid:pRow.invalid,unprocessedDocuments:(d!.results[0] as {documents:number}).documents,scope:"All dates and accounts in selected currency; unprocessed documents across all currencies"}});
});
app.get("/transactions",async c=>{const W=c.get("workspaceId");
 const f=schema.safeParse(c.req.query());if(!f.success)return c.json({code:"INVALID_FILTERS"},422);
 const {cte,args}=scope(f.data,W),db=c.env.DB;
 const [v,r]=await db.batch([versionStmt(db,W),db.prepare(cte+`, paged AS (SELECT id,transaction_date,description,effective_description,amount_minor,currency,type,payment_method,account_id,account_name,masked_identifier,CASE WHEN reference_number IS NULL OR length(reference_number)=0 THEN NULL WHEN length(reference_number)<=4 THEN '••••' ELSE '•••• '||substr(reference_number,-4) END AS masked_reference,'Approved canonical transaction; contributions match report filters' AS inclusion_reason,group_concat(DISTINCT category_name) categories,group_concat(DISTINCT merchant_name) merchants,
 ${sums} FROM scoped GROUP BY id ORDER BY transaction_date DESC,id LIMIT 51 OFFSET ?) SELECT paged.*,(SELECT count(*) FROM transaction_sources s WHERE s.workspace_id=? AND s.transaction_id=paged.id) source_count,
 (SELECT json_group_array(json_object('filename',filename,'locator',locator,'reason',reason)) FROM (SELECT d.filename filename,r.locator_json locator,s.link_reason reason FROM transaction_sources s JOIN raw_transactions r ON r.workspace_id=s.workspace_id AND r.id=s.raw_id JOIN documents d ON d.workspace_id=r.workspace_id AND d.id=r.document_id WHERE s.workspace_id=? AND s.transaction_id=paged.id ORDER BY d.id,r.locator_key LIMIT 20)) sources_json
 FROM paged ORDER BY transaction_date DESC,id`).bind(...args,f.data.offset,W,W)]);
 const version=versionOf(v!);if(f.data.version!==undefined&&f.data.version!==version)return c.json({code:"STALE_SNAPSHOT"},409);
 return c.json({version,rows:r!.results.slice(0,50).map(x=>{const {amount_minor,sources_json,...rest}=x as Metrics&{amount_minor:number;sources_json:string};return {...serialize(rest,f.data.currency),amount:formatMinor(BigInt(amount_minor),f.data.currency),sources:JSON.parse(sources_json)}}),next:r!.results.length>50?f.data.offset+50:null});
});
export default app;
