import {apiFetch} from "./auth-client";
import {LoadingState} from "./workspace-guide";
import {SuggestionNote,SuggestionLabel} from "./suggestion-ui";
import {useEffect,useMemo,useRef,useState} from "react";
import {parseMinor} from "../shared/money";
import {formatSourceRecord} from "./workspace-state";

function allocationFits(amount:string,currency:string,...remaining:string[]){try{const n=parseMinor(amount,currency);return n>0n&&remaining.every(v=>n<=parseMinor(v,currency))}catch{return false}}
type Tx={type:string;id:string;revision:number;description:string;account_name:string;transaction_date:string;currency:string;amount:string;remaining:string;reference_number:string|null;referenceConflict?:boolean};
type Decision={id:string;kind:string;state:string;reason:string;undo_reason:string|null;description:string;counterpart?:string;filename?:string;currency:string;amount:string};
type Overlap={version:number;source:{description:string;amount:string;currency:string;transaction_date:string;reference_number:string|null};matches:Tx[];truncated:boolean;decisions:{id:string;transaction_id:string;decision:string;state:string}[]};
type Matches={anchor:Tx;kind:string;matches:Tx[];truncated:boolean};
type Totals={currency:string;grossExpense:string;refunds:string;expenseReversals:string;netExpense:string;income:string;incomeReversals:string;merchantIncome:string;merchantFees:string;cashOutflow:string;neutralLegs:number;count:number};

async function api<T>(path:string,body?:unknown,signal?:AbortSignal):Promise<T>{
 const r=await apiFetch("/api/v1/reconciliation"+path,{method:body===undefined?"GET":"POST",headers:body===undefined?{}:{"Content-Type":"application/json","X-SmartSpend-Request":"1"},body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",signal});
 if(!r.ok){const e=await r.json().catch(()=>({})) as {code?:string;message?:string};throw Error(e.message??e.code??"Request failed")}return r.json()
}

function Evidence({id}:{id:string}){
 const [data,setData]=useState<{sources:{filename:string;locator:unknown;raw:{cells:string[]};linkReason:string}[];truncated:boolean}|null>(null),[error,setError]=useState("");
 return <details onToggle={e=>{if(e.currentTarget.open&&!data)void api<typeof data>("/transactions/"+id+"/evidence").then(setData).catch(e=>setError(e.message))}}>
  <summary>Source evidence</summary>
  {error&&<p role="alert" className="error">{error}</p>}
  {data?.sources.map((s,i)=>{
   const parsed=formatSourceRecord(s);
   return <div className="source-evidence-card" key={i}>
    <div className="source-evidence-head"><strong>{parsed.title}</strong>{parsed.meta&&<span className="muted">{parsed.meta}</span>}</div>
    {parsed.cells.length>0&&<div className="cell-chip-list">{parsed.cells.map((c,ci)=><span className="cell-chip" key={ci}>{c||"—"}</span>)}</div>}
   </div>;
  })}
  {data?.truncated&&<p className="muted">More sources exist.</p>}
 </details>;
}

function TxDetails({tx,label}:{tx:Tx;label?:string}){
 return <div className="match-detail compare-card">
  {label&&<span className="drawer-eyebrow">{label}</span>}
  <strong>{tx.description}</strong>
  <p>{tx.account_name} · {tx.transaction_date} · <strong>{tx.currency} {tx.amount}</strong></p>
  <p className="muted">Reference: {tx.reference_number??"Not supplied"} · Unallocated: {tx.currency} {tx.remaining}</p>
  <Evidence key={tx.id} id={tx.id}/>
 </div>;
}

export function OverlapReview({documentId,rawId,onChange}:{documentId:string;rawId:string;onChange:()=>Promise<void>}){
 const [data,setData]=useState<Overlap|null>(null),[reason,setReason]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function load(){setError("");try{setData(await api<Overlap>("/overlaps/"+documentId+"/"+rawId))}catch(e){setError((e as Error).message)}}
 async function decide(tx:Tx,decision:"duplicate"|"distinct"){
  if(!data)return;setBusy(true);setError("");
  try{await api("/overlaps",{id:crypto.randomUUID(),documentId,version:data.version,rawId,transactionId:tx.id,transactionRevision:tx.revision,decision,reason});await load();await onChange()}catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 return <details className="overlap-review" onToggle={e=>{if(e.currentTarget.open)void load()}}><summary>Review possible overlaps</summary>{error&&<p role="alert" className="error">{error}</p>}{data&&<><p className="muted">Same account, amount and nearby date are candidates, not proof of a duplicate. Compare the actual statement references and narration.</p><p>Incoming: {data.source.description} · {data.source.transaction_date} · {data.source.currency} {data.source.amount} · {data.source.reference_number??"No reference"}</p>{data.truncated&&<p role="alert">More than 20 candidates. Approval stays blocked for unresolved matches.</p>}{!data.matches.length&&<p>No possible overlaps found.</p>}<label>Decision reason<input value={reason} onChange={e=>setReason(e.target.value)} maxLength={300}/></label><div className="reason-presets">{["Same reference and statement line","Distinct purchase on same day"].map(p=><button type="button" key={p} className="preset-chip" onClick={()=>setReason(p)}>{p}</button>)}</div>{data.matches.map(tx=>{const decision=data.decisions.find(d=>d.transaction_id===tx.id&&d.state==="confirmed");return <div className="match-detail" key={tx.id}>{!decision&&<SuggestionLabel review>Possible overlap</SuggestionLabel>}<TxDetails tx={tx}/>{decision?<p>Confirmed: {decision.decision}</p>:<div className="document-actions"><button className="secondary" disabled={busy||data.truncated||reason.trim().length<3||tx.referenceConflict} onClick={()=>void decide(tx,"duplicate")}>Link duplicate</button><button className="secondary" disabled={busy||reason.trim().length<3} onClick={()=>void decide(tx,"distinct")}>Confirm distinct</button></div>}{tx.referenceConflict&&<p>Conflicting references — duplicate linking blocked.</p>}</div>})}</>}</details>
}

export function ReconciliationScreen({refreshKey,onChange}:{refreshKey:number;onChange:()=>Promise<void>}){
 const [anchors,setAnchors]=useState<Tx[]>([]),[anchorSearch,setAnchorSearch]=useState(""),[offset,setOffset]=useState(0),[next,setNext]=useState<number|null>(null),[matches,setMatches]=useState<Matches|null>(null),[selected,setSelected]=useState(""),[amount,setAmount]=useState(""),[reason,setReason]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[history,setHistory]=useState<{overlaps:Decision[];links:Decision[];truncated:boolean}>({overlaps:[],links:[],truncated:false}),[totals,setTotals]=useState<Totals[]>([]),[extended,setExtended]=useState<{reversals:Decision[];gatewayBatches:Decision[];truncated:boolean}>({reversals:[],gatewayBatches:[],truncated:false});
 const [undoTarget,setUndoTarget]=useState<{scope:string;id:string}|null>(null),[undoReason,setUndoReason]=useState("");
 const [anchorId,setAnchorId]=useState(""),[candidateLoading,setCandidateLoading]=useState(false),[loading,setLoading]=useState(true);
 const candidateRequest=useRef<AbortController|null>(null),refreshRequest=useRef<AbortController|null>(null);

 async function refresh(){
  refreshRequest.current?.abort();const controller=new AbortController();refreshRequest.current=controller;setLoading(true);
  try{const [a,h,t,e]=await Promise.all([api<{transactions:Tx[];next:number|null}>("/anchors?offset="+offset,undefined,controller.signal),api<typeof history>("/history",undefined,controller.signal),api<{currencies:Totals[]}>("/totals",undefined,controller.signal),api<typeof extended>("/extended-history",undefined,controller.signal)]);
   if(controller.signal.aborted||refreshRequest.current!==controller)return;setAnchors(a.transactions);setNext(a.next);setHistory(h);setTotals(t.currencies);setExtended(e)
  }catch(e){if(!controller.signal.aborted&&refreshRequest.current===controller)throw e}finally{if(!controller.signal.aborted&&refreshRequest.current===controller)setLoading(false)}
 }
 useEffect(()=>{void refresh().catch(e=>setError(e.message));return()=>refreshRequest.current?.abort()},[refreshKey,offset]);
 useEffect(()=>()=>candidateRequest.current?.abort(),[]);
 async function choose(id:string){
  candidateRequest.current?.abort();const a=new AbortController();candidateRequest.current=a;
  setAnchorId(id);setSelected("");setAmount("");setReason("");setMatches(null);setError("");setCandidateLoading(!!id);
  if(!id)return;
  try{const result=await api<Matches>("/candidates/"+encodeURIComponent(id),undefined,a.signal);if(a.signal.aborted||candidateRequest.current!==a)return;if(result.anchor.id!==id)throw Error("Candidate identity mismatch");setMatches(result)}
  catch(e){if(!a.signal.aborted&&candidateRequest.current===a)setError((e as Error).message)}
  finally{if(candidateRequest.current===a&&!a.signal.aborted)setCandidateLoading(false)}
 }

 async function confirm(){
  const right=matches?.matches.find(t=>t.id===selected);if(busy||candidateLoading||!matches||matches.anchor.id!==anchorId||!right||!allocationFits(amount,matches.anchor.currency,matches.anchor.remaining,right.remaining))return;setBusy(true);setError("");
  try{await api("/links",{id:crypto.randomUUID(),kind:matches.kind,leftId:matches.anchor.id,rightId:right.id,leftRevision:matches.anchor.revision,rightRevision:right.revision,amount,reason});await choose("");await refresh();await onChange()}catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 async function undo(scope:string,id:string,why:string){
  if(why.trim().length<3){setError("Enter an undo reason of at least 3 characters.");return}
  setBusy(true);setError("");try{await api("/"+scope+"/"+id+"/undo",{reason:why});await choose("");setUndoTarget(null);setUndoReason("");await refresh();await onChange()}catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 const filteredAnchors=useMemo(()=>{
  const q=anchorSearch.trim().toLowerCase();
  if(!q)return anchors;
  return anchors.filter(a=>(a.description+" "+a.account_name+" "+a.transaction_date+" "+a.amount).toLowerCase().includes(q));
 },[anchors,anchorSearch]);

 const counterpart=matches?.matches.find(t=>t.id===selected);

 return <section className="preview-section reconciliation-screen" aria-label="Reconciliation" aria-busy={loading||busy}>
  <h2>Reconciliation</h2>
  <p className="muted">Review matches manually. Matching does not reclassify transactions. Card repayments, owned transfers and gateway payout legs are already neutral when explicitly approved as such.</p>
  {error&&<p role="alert" className="report-error">{error}</p>}

  <div className="panel mapping-form" data-guide-target="reconcile">
   <h3>Match a transaction</h3>{loading&&<LoadingState label="Loading reconciliation…" detail="Retrieving transactions and previous decisions."/>}{busy&&<LoadingState label="Saving reconciliation decision…"/>}
   <div className="mapping-grid">
    <label>Filter outgoing anchors<input type="search" value={anchorSearch} onChange={e=>setAnchorSearch(e.target.value)} placeholder="Search description, account or amount"/></label>
    <label>Outgoing transaction<select aria-label="Outgoing transaction" disabled={busy||loading} value={anchorId} onChange={e=>void choose(e.target.value)}><option value="">Choose an outgoing transaction ({filteredAnchors.length})</option>{filteredAnchors.map(a=><option key={a.id} value={a.id}>{a.transaction_date} · {a.description} · {a.currency} {a.amount}</option>)}</select></label>
   </div>
   <div className="document-actions">{offset>0&&<button className="secondary" disabled={busy} onClick={()=>{void choose("");setOffset(Math.max(0,offset-20))}}>Previous candidates</button>}{next!==null&&<button className="secondary" disabled={busy} onClick={()=>{void choose("");setOffset(next)}}>More outgoing transactions</button>}</div>

   {candidateLoading&&<p role="status">Loading matching transactions…</p>}
   {matches&&<>
    <div className="compare-grid">
     <TxDetails tx={matches.anchor} label="Outgoing leg (anchor)"/>
     <div className="compare-bridge">
      <span className="status-badge" data-kind="pending">{matches.kind.replaceAll("_"," ")}</span>
      <p className="muted">{matches.matches.length} candidate{matches.matches.length===1?"":"s"}</p>
     </div>
     <div>
      {counterpart?<TxDetails tx={counterpart} label="Selected counterpart"/>:<div className="match-detail compare-card"><span className="drawer-eyebrow">Counterpart leg</span><p className="muted">Select a matching counterpart below to inspect side-by-side evidence.</p></div>}
     </div>
    </div>

    {matches.truncated&&<p>More than 20 possible matches. Review manually.</p>}
    {matches.matches.length===0&&<p role="status" className="empty">No matching counterpart found. Leave this transaction unlinked until verified.</p>}
    {matches.matches.length>0&&<SuggestionNote review={matches.matches.length>1||matches.truncated} title={matches.matches.length===1&&!matches.truncated?"Possible counterpart found":"Possible counterparts need review"}>Compare source evidence before confirming. A candidate is not a verified link.</SuggestionNote>}

    <div className="mapping-grid">
     <label data-suggestion={matches.matches.length===1&&!matches.truncated?(selected===matches.matches[0]?.id?"selected":"available"):undefined}>Counterpart<select value={selected} onChange={e=>{setSelected(e.target.value);const t=matches.matches.find(x=>x.id===e.target.value);setAmount(matches.kind==="purchase_refund"?"":t?.amount??"")}}><option value="">Select counterpart</option>{matches.matches.map(t=><option key={t.id} value={t.id}>{t.transaction_date} · {t.description} · {t.currency} {t.amount}</option>)}</select></label>
     <label>Allocation amount<input value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Exact positive amount"/></label>
    </div>
   </>}

   <label>Decision reason<input value={reason} onChange={e=>setReason(e.target.value)} maxLength={300} placeholder="Required reason to link transactions"/></label>
   <div className="reason-presets">
    {["Matched internal transfer legs","Matched credit card repayment","Matched purchase refund"].map(p=><button type="button" key={p} className="preset-chip" onClick={()=>setReason(p)}>{p}</button>)}
   </div>
   {matches&&selected&&amount&&!allocationFits(amount,matches.anchor.currency,matches.anchor.remaining,counterpart?.remaining??"0")&&<p role="alert" className="error">Allocation must be positive and within both remaining amounts.</p>}
   {matches&&<button className="primary" disabled={busy||!selected||!allocationFits(amount,matches.anchor.currency,matches.anchor.remaining,counterpart?.remaining??"0")||reason.trim().length<3} onClick={()=>void confirm()}>Confirm link</button>}
  </div>

  <GatewayReview refreshKey={refreshKey} onChange={async()=>{await refresh();await onChange()}}/>

  <h3 className="list-heading">Decision history</h3>
  <div className="panel" data-guide-target="reconcile-history">
   {!loading&&!error&&!history.links.length&&!history.overlaps.length&&!extended.reversals.length&&!extended.gatewayBatches.length&&<p className="empty">No reconciliation decisions yet.</p>}
   {(["overlaps","links","reversals","gateway-batches"] as const).flatMap(scope=>(scope==="reversals"?extended.reversals:scope==="gateway-batches"?extended.gatewayBatches:history[scope]).map(d=>{
    const isUndoing=undoTarget?.scope===scope&&undoTarget.id===d.id;
    return <div className="document-row" key={d.id}>
     <div className="document-name">
      <div className="doc-title-line"><strong>{d.kind.replaceAll("_"," ")}</strong><span className="status-badge" data-kind={d.state==="confirmed"?"verified":"neutral"}>{d.state}</span></div>
      <span>{d.description}{d.counterpart?" ↔ "+d.counterpart:""} {d.filename?" · "+d.filename:""} · {d.currency} {d.amount}</span>
      <span className="muted">{d.reason}{d.undo_reason?" · Undo: "+d.undo_reason:""}</span>
     </div>
     {d.state==="confirmed"&&!isUndoing&&<button className="secondary" disabled={busy} onClick={()=>{setUndoTarget({scope,id:d.id});setUndoReason("")}}>Undo decision</button>}
     {isUndoing&&<form className="inline-undo-form" onSubmit={e=>{e.preventDefault();void undo(scope,d.id,undoReason)}}>
      <input aria-label="Undo reason" required minLength={3} maxLength={300} placeholder="Reason for undo" value={undoReason} onChange={e=>setUndoReason(e.target.value)}/>
      <button type="submit" className="secondary danger" disabled={busy||undoReason.trim().length<3}>Confirm undo</button>
      <button type="button" className="text-action" onClick={()=>{setUndoTarget(null);setUndoReason("")}}>Cancel</button>
     </form>}
    </div>;
   }))}
   {(history.truncated||extended.truncated)&&<p className="muted">Showing most recent 50 decisions per type.</p>}
  </div>

  <h3 className="list-heading">Reconciliation totals</h3>
  <p className="muted">All approved dates; currencies are separate. Refunds reduce net spending even if not linked. Merchant activity and unallocated cash are separate. Not a bank balance.</p>
  {totals.map(t=><div key={t.currency} className="panel reconciliation-totals"><strong>{t.currency} · {t.count} transactions</strong><p>Gross expenses: {t.grossExpense} · Refunds: {t.refunds} · Expense reversals: {t.expenseReversals} · Net expenses: {t.netExpense}</p><p>Net income: {t.income} · Income reversals: {t.incomeReversals} · Neutral movement legs: {t.neutralLegs}</p><p>Merchant net income: {t.merchantIncome} · Merchant fees: {t.merchantFees} · Cash outflow: {t.cashOutflow}</p></div>)}
 </section>;
}

export function ReversalReview({documentId,rawId,onChange}:{documentId:string;rawId:string;onChange:()=>Promise<void>}){
 const [data,setData]=useState<{version:number;source:{description:string;currency:string;amount:string};matches:Tx[];truncated:boolean}|null>(null),[id,setId]=useState(""),[reason,setReason]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const chosen=data?.matches.find(t=>t.id===id);
 const fits=!!data&&!!chosen&&allocationFits(data.source.amount.replace(/^-/,""),data.source.currency,chosen.remaining);
 async function confirm(){if(!data||!chosen||!fits)return;setBusy(true);setError("");try{await api("/reversals",{id:crypto.randomUUID(),documentId,rawId,version:data.version,originalId:chosen.id,originalRevision:chosen.revision,reason});await onChange()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <details className="overlap-review" onToggle={e=>{if(e.currentTarget.open)void api<typeof data>("/reversals/"+documentId+"/"+rawId).then(setData).catch(e=>setError(e.message))}}><summary>Link a reversal</summary>{error&&<p role="alert" className="error">{error}</p>}{data&&<><p className="muted">Only confirm when this row reverses a specific earlier purchase, fee or income. {data.source.currency} {data.source.amount}</p>{data.truncated&&<p>Showing 20 possible originals.</p>}<label>Original transaction<select value={id} onChange={e=>setId(e.target.value)}><option value="">Select original</option>{data.matches.map(t=><option key={t.id} value={t.id}>{t.transaction_date} · {t.description} · {t.amount}</option>)}</select></label>{chosen&&<TxDetails tx={chosen}/>}{chosen&&!fits&&<p role="alert">This reversal exceeds the original transaction’s remaining amount.</p>}<label>Reversal reason<input value={reason} maxLength={300} onChange={e=>setReason(e.target.value)}/></label><button className="secondary" disabled={busy||!chosen||!fits||reason.trim().length<3} onClick={()=>void confirm()}>Approve linked reversal</button></>}</details>;
}

function GatewayReview({refreshKey,onChange}:{refreshKey:number;onChange:()=>Promise<void>}){
 const [payouts,setPayouts]=useState<{id:string;description:string;currency:string;amount:string;reference_number:string|null}[]>([]),[id,setId]=useState(""),[data,setData]=useState<{amount:string;currency:string;components:Tx[];truncated:boolean}|null>(null),[selected,setSelected]=useState<string[]>([]),[reason,setReason]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const componentRequest=useRef<AbortController|null>(null);
 useEffect(()=>{const a=new AbortController();void api<{payouts:typeof payouts}>("/gateway-payouts",undefined,a.signal).then(r=>{if(!a.signal.aborted)setPayouts(r.payouts)}).catch(e=>{if(!a.signal.aborted)setError(e.message)});return()=>a.abort()},[refreshKey]);
 useEffect(()=>()=>componentRequest.current?.abort(),[]);
 async function choose(v:string){componentRequest.current?.abort();const a=new AbortController();componentRequest.current=a;setId(v);setData(null);setSelected([]);setReason("");setError("");if(v)try{const result=await api<NonNullable<typeof data>>("/gateway-payouts/"+encodeURIComponent(v)+"/components",undefined,a.signal);if(!a.signal.aborted&&componentRequest.current===a)setData(result)}catch(e){if(!a.signal.aborted&&componentRequest.current===a)setError((e as Error).message)}}
 async function confirm(){if(busy||!data||!id||data.truncated||!selected.length||reason.trim().length<3)return;setBusy(true);setError("");try{await api("/gateway-batches",{id:crypto.randomUUID(),payoutLinkId:id,componentIds:selected,reason});setId("");setData(null);setSelected([]);setReason("");await onChange()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <div className="panel mapping-form"><h3>Verify gateway settlement batch</h3><p className="muted">First confirm the gateway-to-bank payout link above. Then select its sales, refunds and fees. Shared reference and exact sum are checked by the database.</p>{error&&<p role="alert">{error}</p>}<label>Matched payout<select disabled={busy} value={id} onChange={e=>void choose(e.target.value)}><option value="">Choose payout</option>{payouts.map(p=><option key={p.id} value={p.id}>{p.description} · {p.currency} {p.amount} · {p.reference_number??"No reference"}</option>)}</select></label>{data&&<><p>Target payout: {data.currency} {data.amount}</p>{data.truncated&&<p>More than 20 components; this batch requires manual review outside this limited workflow.</p>}{data.components.map(t=><div key={t.id} className="match-detail"><label className="checkbox-label"><input type="checkbox" checked={selected.includes(t.id)} onChange={e=>setSelected(old=>e.target.checked?[...old,t.id]:old.filter(x=>x!==t.id))}/>{t.description} · {t.type.replaceAll("_"," ")} · {t.currency} {t.amount}</label><Evidence id={t.id}/></div>)}<label>Settlement reason<input value={reason} onChange={e=>setReason(e.target.value)} maxLength={300}/></label><button className="secondary" disabled={busy||data.truncated||!selected.length||reason.trim().length<3} onClick={()=>void confirm()}>Confirm settlement batch</button></>}</div>;
}
