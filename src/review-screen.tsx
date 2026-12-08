import {apiFetch} from "./auth-client";
import {LoadingState} from "./workspace-guide";
import {suggestEconomicType,reversalHint} from "./statement-guidance";
import {SuggestionNote,SuggestedField,suggestionState} from "./suggestion-ui";
import {useEffect,useMemo,useState} from "react";
import {approvalTypeSchema} from "../shared/normalization";
import {OverlapReview,ReversalReview} from "./reconciliation-screen";
import {formatLocator} from "./workspace-state";

type QueueRow={raw_id:string;document_id:string;version:number;disposition:string;transaction_date:string|null;description:string|null;amount:string|null;reason:string|null;balance_status:string;currency:string;filename:string;source:{cells:string[]};locator:unknown;linked_type:string|null};
type FilterMode="all"|"ready"|"blocked"|"invalid"|"linked";

async function api<T>(path:string,data?:unknown):Promise<T>{
 const r=await apiFetch("/api/v1"+path,{method:data===undefined?"GET":"POST",headers:data===undefined?{}:{"Content-Type":"application/json","X-SmartSpend-Request":"1"},body:data===undefined?undefined:JSON.stringify(data),cache:"no-store"});
 if(!r.ok){const e=await r.json().catch(()=>({})) as {code?:string;message?:string};throw Error(e.message??e.code??"Request failed")}return r.json();
}

function EditFields({date,setDate,description,setDescription,amount,setAmount,type,setType,reason,setReason,currency,editable=true}:{date:string;setDate:(v:string)=>void;description:string;setDescription:(v:string)=>void;amount:string;setAmount:(v:string)=>void;type:string;setType:(v:string)=>void;reason:string;setReason:(v:string)=>void;currency:string;editable?:boolean}){
 return <>
  <div className="mapping-grid">{editable&&<><label>Correct date<input required type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>Correct signed amount ({currency})<input required value={amount} onChange={e=>setAmount(e.target.value)}/></label><label>Correct description<input required maxLength={4096} value={description} onChange={e=>setDescription(e.target.value)}/></label></>}<label data-suggestion={suggestionState(type,suggestEconomicType(description,amount)?.type)}>Economic type<SuggestedField state={suggestionState(type,suggestEconomicType(description,amount)?.type)}/><select required value={type} onChange={e=>setType(e.target.value)}><option value="">Select confirmed type</option>{approvalTypeSchema.options.map(t=><option key={t} value={t}>{t.replaceAll("_"," ")}</option>)}</select></label><label>Decision reason<input required minLength={3} maxLength={300} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Audit reason (min 3 chars)"/></label></div>
  <div className="reason-presets" aria-label="Audit reason presets">
   {["Verified against statement","Confirmed personal expense","Confirmed business spend","Corrected extracted value"].map(preset=><button type="button" key={preset} className="preset-chip" onClick={()=>setReason(preset)}>{preset}</button>)}
  </div>
 </>;
}

function isRowReady(row:QueueRow,correct:boolean):boolean{
 return correct?row.balance_status==="unavailable"&&!row.linked_type:row.disposition==="candidate"&&!row.linked_type&&["passed","unavailable"].includes(row.balance_status);
}

function ReviewItem({row,onChange}:{row:QueueRow;onChange:()=>Promise<void>}){
 const [date,setDate]=useState(row.transaction_date??""),[description,setDescription]=useState(row.description??""),[amount,setAmount]=useState(row.amount??""),[type,setType]=useState(suggestEconomicType(row.description,row.amount)?.type??""),[reason,setReason]=useState(""),[correct,setCorrect]=useState(row.disposition==="invalid"),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const permitted=isRowReady(row,correct);const [advanced,setAdvanced]=useState(false);
 async function save(){if(!permitted||busy||!type||reason.trim().length<3)return;setBusy(true);setError("");try{if(correct)await api("/review/sources/correct",{id:crypto.randomUUID(),documentId:row.document_id,rawId:row.raw_id,version:row.version,date,description,amount,type,reason});else await api("/ledger/documents/"+row.document_id+"/approve",{version:row.version,rawId:row.raw_id,type,reason});await onChange()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <article className="panel review-item">
  <div className="report-heading">
   <div>
    <h3>{row.description??"Invalid source row"}</h3>
    <p className="muted">{row.filename} · {formatLocator(row.locator)} · {row.amount===null?"Unknown amount":row.currency+" "+row.amount}</p>
   </div>
   <div className="document-actions">
    <span className="status-badge" data-kind={row.disposition==="invalid"?"blocked":"pending"}>{row.disposition}</span>
    <span className="status-badge" data-kind={row.balance_status==="passed"?"verified":row.balance_status==="unavailable"?"neutral":"blocked"}>Balance: {row.balance_status}</span>
   </div>
  </div>
  {row.reason&&<p className="report-error">{row.reason}</p>}
  {row.disposition==="candidate"&&!row.linked_type&&(suggestEconomicType(description,amount)?<SuggestionNote title={"Suggested economic type: "+suggestEconomicType(description,amount)?.type.replaceAll("_"," ")}>{suggestEconomicType(description,amount)?.note}. Verify against the original before approving.</SuggestionNote>:<SuggestionNote review title="Manual decision needed">No reliable type suggestion for these values.</SuggestionNote>)}
  <div className="source-evidence-card">
   <div className="source-evidence-head"><strong>Original extracted cells</strong><span className="muted">{formatLocator(row.locator)}</span></div>
   <div className="cell-chip-list">{row.source.cells.map((c,i)=><span className="cell-chip" key={i}>{c||"—"}</span>)}</div>
  </div>
  {error&&<p role="alert" className="error">{error}</p>}
  {row.linked_type==="reversal"?<p>Pending reversal: select the original below.</p>:<><label className="checkbox-label"><input type="checkbox" checked={correct} disabled={row.disposition==="invalid"} onChange={e=>setCorrect(e.target.checked)}/> Correct extracted values from verified evidence</label>{!permitted&&<p className="muted">Approval is blocked for this mode. Check statement balances or revise the mapping in Documents.</p>}<form className="mapping-form" onSubmit={e=>{e.preventDefault();void save()}}><EditFields {...{date,setDate,description,setDescription,amount,setAmount,type,setType,reason,setReason,currency:row.currency,editable:correct}}/><button className="primary" disabled={!permitted||busy||!type||reason.trim().length<3}>{busy?"Saving review…":correct?"Correct and approve":"Approve reviewed row"}</button></form></>}
  {row.disposition==="candidate"&&["passed","unavailable"].includes(row.balance_status)&&<><OverlapReview documentId={row.document_id} rawId={row.raw_id} onChange={onChange}/>{(advanced||reversalHint(row.description)||row.linked_type==="reversal")?<ReversalReview documentId={row.document_id} rawId={row.raw_id} onChange={onChange}/>:<button type="button" className="text-action" onClick={()=>setAdvanced(true)}>Show reversal option</button>}</>}
 </article>;
}

export function ReviewScreen({refreshKey,onChange}:{refreshKey:number;onChange:()=>void}){
 const [rows,setRows]=useState<QueueRow[]>([]),[next,setNext]=useState<number|null>(null),[offset,setOffset]=useState(0),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 const [filterMode,setFilterMode]=useState<FilterMode>("all");
 async function load(at=0){setLoading(true);setError("");try{const p=await api<{rows:QueueRow[];next:number|null}>("/review/queue?offset="+at);setRows(p.rows);setNext(p.next);setOffset(at)}catch(e){setError((e as Error).message)}finally{setLoading(false)}}
 useEffect(()=>{void load()},[refreshKey]);

 const counts=useMemo(()=>({
  all:rows.length,
  ready:rows.filter(r=>isRowReady(r,r.disposition==="invalid")).length,
  blocked:rows.filter(r=>!isRowReady(r,r.disposition==="invalid")&&r.disposition!=="invalid"&&!r.linked_type).length,
  invalid:rows.filter(r=>r.disposition==="invalid").length,
  linked:rows.filter(r=>!!r.linked_type).length
 }),[rows]);

 const visible=useMemo(()=>rows.filter(r=>{
  if(filterMode==="ready")return isRowReady(r,r.disposition==="invalid");
  if(filterMode==="blocked")return !isRowReady(r,r.disposition==="invalid")&&r.disposition!=="invalid"&&!r.linked_type;
  if(filterMode==="invalid")return r.disposition==="invalid";
  if(filterMode==="linked")return !!r.linked_type;
  return true;
 }),[rows,filterMode]);

 return <section aria-label="Review queue" className="review-queue" data-guide-target="review" aria-busy={loading}>
  <div className="scope-line">
   <span className="muted">Pending and invalid normalized rows across statements. Triage counts apply to this page only. Original records remain unchanged.</span>
   <a className="secondary" href="#documents">Open documents and mappings</a>
  </div>
  {rows.length>0&&<div className="triage-bar" role="group" aria-label="Filter review queue">
   {([["all","All ("+counts.all+")"],["ready","Ready ("+counts.ready+")"],["blocked","Balance blocked ("+counts.blocked+")"],["invalid","Invalid ("+counts.invalid+")"],["linked","Linked/reversals ("+counts.linked+")"]] as const).map(([key,label])=><button key={key} type="button" className="preset-chip" aria-pressed={filterMode===key} onClick={()=>setFilterMode(key)}>{label}</button>)}
  </div>}
  {error&&<p role="alert" className="report-error">{error}</p>}
  {loading&&<LoadingState label="Loading review queue…" detail="Retrieving pending and invalid records." blocks={2}/>}
  {!loading&&!error&&!visible.length&&<div className="rich-empty"><p className="empty">{rows.length?"No items match the selected triage filter.":"No unresolved normalized rows on this page."}</p></div>}
  {!loading&&visible.map(r=><ReviewItem key={r.raw_id+":"+r.version} row={r} onChange={async()=>{await load(0);onChange()}}/>)}
  <div className="document-actions">{offset>0&&<button className="secondary" disabled={loading} onClick={()=>void load(Math.max(0,offset-25))}>Previous review page</button>}{next!==null&&<button className="secondary" disabled={loading} onClick={()=>void load(next)}>Next review page</button>}</div>
 </section>;
}
