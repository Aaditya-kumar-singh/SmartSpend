import {useEffect,useRef,useState} from "react";
import {apiFetch} from "./auth-client";
import {approvalTypeSchema} from "../shared/normalization";
import {formatJsonSummary,formatSourceRecord} from "./workspace-state";

type Transaction={
 id:string;
 transaction_date:string;
 description:string;
 effective_description:string|null;
 amount:string;
 currency:string;
 type:string;
 payment_method:string;
 revision:number;
};

type AuditEvent={
 id:string;
 action:string;
 reason:string;
 before_json:string|null;
 after_json:string|null;
 created_at:string;
};

type Detail={
 transaction:Transaction;
 audit:AuditEvent[];
 auditNext:string|null;
};

export type InspectorTarget={
 id:string;
 description:string;
 transaction_date:string;
 amount:string;
 currency:string;
 account_name:string;
 type:string;
 payment_method:string;
 categories:string;
 merchants:string;
 source_count:number;
 sources:unknown[];
 initialTab?:"evidence"|"edit"|"audit";
};

async function reviewApi<T>(path:string,data?:unknown,signal?:AbortSignal):Promise<T>{
 const r=await apiFetch("/api/v1"+path,{
  method:data===undefined?"GET":"POST",
  headers:data===undefined?{}:{"Content-Type":"application/json","X-SmartSpend-Request":"1"},
  body:data===undefined?undefined:JSON.stringify(data),
  cache:"no-store",signal
 });
 if(!r.ok){
  const e=await r.json().catch(()=>({})) as {code?:string;message?:string};
  throw Error(e.message??e.code??"Request failed");
 }
 return r.json();
}

export function EvidenceDrawer({
 target,
 onClose,
 onChanged
}:{
 target:InspectorTarget;
 onClose:()=>void;
 onChanged:()=>void;
}){
 const dialog=useRef<HTMLDialogElement>(null);
 const request=useRef<AbortController|null>(null),active=useRef(false),saving=useRef(false);
 const [savingUi,setSavingUi]=useState(false);
 const [sources,setSources]=useState<unknown[]|null>(null),[sourceError,setSourceError]=useState(""),[sourceLoading,setSourceLoading]=useState(false),[sourceTruncated,setSourceTruncated]=useState(false);
 const sourceRequest=useRef<AbortController|null>(null);
 const [tab,setTab]=useState<"evidence"|"edit"|"audit">(target?.initialTab??"evidence");
 const [detail,setDetail]=useState<Detail|null>(null);
 const [loading,setLoading]=useState(false);
 const [date,setDate]=useState("");
 const [description,setDescription]=useState("");
 const [amount,setAmount]=useState("");
 const [type,setType]=useState("");
 const [payment,setPayment]=useState("");
 const [reason,setReason]=useState("");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [message,setMessage]=useState("");

 async function loadDetail(txId:string){
  request.current?.abort();const a=new AbortController();request.current=a;
  setLoading(true);
  setError("");
  setDetail(null);
  try{
   const d=await reviewApi<Detail>("/review/transactions/"+encodeURIComponent(txId),undefined,a.signal);
   if(!active.current||a.signal.aborted||request.current!==a)return;
   if(d.transaction.id!==txId)throw Error("Transaction identity mismatch. Reopen the record.");
   setDetail(d);
   const t=d.transaction;
   setDate(t.transaction_date);
   setDescription(t.effective_description??t.description);
   setAmount(t.amount);
   setType(t.type);
   setPayment(t.payment_method);
  }catch(e){
   if(active.current&&!a.signal.aborted&&request.current===a)setError((e as Error).message);
  }finally{
   if(active.current&&request.current===a)setLoading(false);
  }
 }

 async function loadSources(){
  sourceRequest.current?.abort();const a=new AbortController();sourceRequest.current=a;
  setSourceLoading(true);setSourceError("");
  try{
   const d=await reviewApi<{sources:unknown[];truncated:boolean}>("/reconciliation/transactions/"+encodeURIComponent(target.id)+"/evidence",undefined,a.signal);
   if(active.current&&!a.signal.aborted&&sourceRequest.current===a){setSources(d.sources);setSourceTruncated(d.truncated)}
  }catch(e){if(active.current&&!a.signal.aborted)setSourceError((e as Error).message)}
  finally{if(active.current&&sourceRequest.current===a)setSourceLoading(false)}
 }
 useEffect(()=>{
  active.current=true;const el=dialog.current;
  if(el&&!el.open)el.showModal();
  if(target.initialTab==="edit"||target.initialTab==="audit")void loadDetail(target.id);
  else void loadSources();
  return()=>{active.current=false;request.current?.abort();sourceRequest.current?.abort()};
 },[target.id]);

 function switchTab(next:"evidence"|"edit"|"audit"){
  if(saving.current)return;
  setTab(next);
  if(next==="evidence"&&!sources&&!sourceLoading)void loadSources();
  setError("");
  setMessage("");
  if(target&&(next==="edit"||next==="audit")&&!detail&&!loading){
   void loadDetail(target.id);
  }
 }

 async function loadOlder(){
  if(!detail?.auditNext||busy||saving.current)return;
  request.current?.abort();const a=new AbortController();request.current=a;
  setBusy(true);
  setError("");
  try{
   const d=await reviewApi<Detail>("/review/transactions/"+encodeURIComponent(target.id)+"?cursor="+encodeURIComponent(detail.auditNext),undefined,a.signal);
   if(!active.current||a.signal.aborted||request.current!==a)return;
   if(d.transaction.id!==target.id||d.transaction.revision!==detail.transaction.revision)throw Error("Transaction changed. Reopen the record to refresh audit history.");
   setDetail(cur=>cur?{...cur,audit:[...cur.audit,...d.audit.filter(a=>!cur.audit.some(old=>old.id===a.id))],auditNext:d.auditNext}:cur);
  }catch(e){
   if(active.current&&!a.signal.aborted)setError((e as Error).message);
  }finally{
   if(active.current&&request.current===a)setBusy(false);
  }
 }

 async function saveCorrection(){
  if(!active.current||!dialog.current?.open||!detail||detail.transaction.id!==target.id||busy||loading||saving.current||reason.trim().length<3)return;
  saving.current=true;setSavingUi(true);setBusy(true);
  setError("");
  setMessage("");
  try{
   await reviewApi("/review/transactions/"+encodeURIComponent(target.id)+"/correct",{
    id:crypto.randomUUID(),
    revision:detail.transaction.revision,
    date,
    description,
    amount,
    type,
    paymentMethod:payment,
    reason
   });
   onChanged();
   if(active.current){setReason("");await loadDetail(target.id);if(active.current)setMessage("Correction saved with original evidence and audit history.")}
  }catch(e){
   if(active.current)setError((e as Error).message);
  }finally{
   saving.current=false;if(active.current){setSavingUi(false);setBusy(false)}
  }
 }

 const current=detail?.transaction;
 const close=()=>{if(!saving.current){active.current=false;request.current?.abort();sourceRequest.current?.abort();dialog.current?.close()}};
 return <dialog
  ref={dialog}
  className="evidence-drawer"
  aria-labelledby="drawer-title"
  onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close()}}}
  onCancel={e=>{e.preventDefault();close()}}
  onClose={onClose}
  onClick={e=>{
   if(e.target===e.currentTarget){
    const r=e.currentTarget.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
   }
  }}
 >
  {target&&<div className="drawer-inner">
   <div className="drawer-header">
    <div>
     <span className="drawer-eyebrow">{target.account_name} · {current?.transaction_date??target.transaction_date}</span>
     <h2 id="drawer-title">{current?(current.effective_description??current.description):target.description}</h2>
     <p className="muted">{current?.currency??target.currency} {current?.amount??target.amount} · {(current?.type??target.type).replaceAll("_"," ")}</p>
    </div>
    <button type="button" className="secondary" disabled={savingUi} onClick={close}>Close</button>
   </div>
   <div className="drawer-tabs" role="tablist" aria-label="Transaction inspector sections" onKeyDown={e=>{const tabs=["evidence","edit","audit"] as const;const i=tabs.indexOf(tab);const next=e.key==="ArrowRight"?tabs[(i+1)%3]:e.key==="ArrowLeft"?tabs[(i+2)%3]:e.key==="Home"?tabs[0]:e.key==="End"?tabs[2]:undefined;if(next&&!saving.current){e.preventDefault();switchTab(next);document.getElementById("drawer-tab-"+next)?.focus()}}}>
    <button type="button" role="tab" id="drawer-tab-evidence" aria-controls="drawer-panel-evidence" tabIndex={tab==="evidence"?0:-1} disabled={savingUi} aria-selected={tab==="evidence"} className="drawer-tab" onClick={()=>switchTab("evidence")}>Sources ({target.source_count})</button>
    <button type="button" role="tab" id="drawer-tab-edit" aria-controls="drawer-panel-edit" tabIndex={tab==="edit"?0:-1} disabled={savingUi} aria-selected={tab==="edit"} className="drawer-tab" onClick={()=>switchTab("edit")}>Correct record</button>
    <button type="button" role="tab" id="drawer-tab-audit" aria-controls="drawer-panel-audit" tabIndex={tab==="audit"?0:-1} disabled={savingUi} aria-selected={tab==="audit"} className="drawer-tab" onClick={()=>switchTab("audit")}>Audit log</button>
   </div>
   {error&&<p role="alert" className="report-error">{error}</p>}
   {message&&<p role="status" className="mapping-note">{message}</p>}
   {tab==="evidence"&&<div className="drawer-body" role="tabpanel" id="drawer-panel-evidence" aria-labelledby="drawer-tab-evidence">
    <p className="muted">Canonical ledger records remain linked to immutable raw source rows. Duplicate links never multiply totals.</p>
    {sourceLoading&&<p role="status">Loading original extracted evidence…</p>}{sourceError&&<p role="alert">{sourceError} <button type="button" className="secondary" onClick={()=>void loadSources()}>Retry sources</button></p>}{(sources??target.sources).length===0&&!sourceLoading&&<p className="empty">No source rows available.</p>}
    <div className="drawer-source-list">
     {(sources??target.sources).map((src,i)=>{
      const parsed=formatSourceRecord(src);
      return <div className="source-evidence-card" key={i}>
       <div className="source-evidence-head"><strong>{parsed.title}</strong>{parsed.meta&&<span className="muted">{parsed.meta}</span>}</div>
       {parsed.cells.length>0&&<div className="cell-chip-list">{parsed.cells.map((c,ci)=><span className="cell-chip" key={ci}>{c||"—"}</span>)}</div>}
      </div>;
     })}
    </div>
    {(sourceTruncated||target.source_count>20)&&<p className="muted">First 20 sources shown.</p>}
   </div>}
   {tab==="edit"&&<div className="drawer-body" role="tabpanel" id="drawer-panel-edit" aria-labelledby="drawer-tab-edit">
    {loading&&<p role="status">Loading transaction record…</p>}{!loading&&!detail&&error&&<button type="button" className="secondary" onClick={()=>void loadDetail(target.id)}>Retry record</button>}
    {detail&&<>
     <p className="muted">Original narration: <strong>{detail.transaction.description}</strong></p>
     <p className="muted">Linked records must be reconciled first. Date and amount changes require an unverified balance statement. Account and currency are fixed.</p>
     {detail.transaction.type==="reversal"?<p className="empty">Reversal records are governed by their linked original transaction.</p>:<form className="mapping-form" onSubmit={e=>{e.preventDefault();void saveCorrection()}}>
      <fieldset className="drawer-fields" disabled={busy||loading}><div className="mapping-grid">
       <label>Correct date<input required type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
       <label>Correct signed amount ({detail.transaction.currency})<input required value={amount} onChange={e=>setAmount(e.target.value)}/></label>
       <label>Correct description<input required maxLength={4096} value={description} onChange={e=>setDescription(e.target.value)}/></label>
       <label>Economic type<select required value={type} onChange={e=>setType(e.target.value)}><option value="">Select confirmed type</option>{approvalTypeSchema.options.map(t=><option key={t} value={t}>{t.replaceAll("_"," ")}</option>)}</select></label>
       <label>Payment method<input required maxLength={64} value={payment} onChange={e=>setPayment(e.target.value)}/></label>
       <label>Decision reason<input required minLength={3} maxLength={300} placeholder="Required audit explanation" value={reason} onChange={e=>setReason(e.target.value)}/></label>
      </div>
      <div className="reason-presets" aria-label="Quick audit reason presets">
       {["Corrected narration details","Confirmed economic type","Verified against source PDF"].map(preset=><button type="button" key={preset} className="preset-chip" onClick={()=>setReason(preset)}>{preset}</button>)}
      </div>
      <button className="primary" disabled={busy||loading||reason.trim().length<3}>Save correction</button></fieldset>
     </form>}
    </>}
   </div>}
   {tab==="audit"&&<div className="drawer-body" role="tabpanel" id="drawer-panel-audit" aria-labelledby="drawer-tab-audit">
    {loading&&<p role="status">Loading audit history…</p>}{!loading&&!detail&&error&&<button type="button" className="secondary" onClick={()=>void loadDetail(target.id)}>Retry record</button>}
    {detail&&<>
     <p role="status" className="muted">{detail.audit.length} events loaded{detail.auditNext?" · More history available":""}</p>
     <div className="audit-timeline">
      {detail.audit.map(a=>{
       const before=formatJsonSummary(a.before_json);
       const after=formatJsonSummary(a.after_json);
       return <article className="audit-card" key={a.id}>
        <div className="audit-card-head"><strong>{a.action.replaceAll("_"," ")}</strong><time className="muted">{a.created_at}</time></div>
        <p>{a.reason}</p>
        {(before.length>0||after.length>0)&&<div className="audit-diff-grid">
         {before.length>0&&<div className="audit-diff-col"><span className="audit-diff-label">Before</span>{before.map((item,idx)=><div key={idx} className="audit-kv"><span>{item.key}:</span> <strong>{item.value}</strong></div>)}</div>}
         {after.length>0&&<div className="audit-diff-col"><span className="audit-diff-label">After</span>{after.map((item,idx)=><div key={idx} className="audit-kv"><span>{item.key}:</span> <strong>{item.value}</strong></div>)}</div>}
        </div>}
       </article>;
      })}
     </div>
     {detail.auditNext&&<button type="button" className="secondary" disabled={busy} onClick={()=>void loadOlder()}>Load older audit events</button>}
    </>}
   </div>}
  </div>}
 </dialog>;
}
