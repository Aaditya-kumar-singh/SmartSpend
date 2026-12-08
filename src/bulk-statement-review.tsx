import {useEffect,useRef,useState} from "react";
import {approvalTypeSchema} from "../shared/normalization";
import {suggestEconomicType} from "./statement-guidance";
import {SuggestionLabel,suggestionState} from "./suggestion-ui";
export type ReviewRow={rawId:string;date:string|null;description:string|null;amount:string|null;disposition:string;transactionId:string|null;approvedType:string|null};
export function BulkStatementReview({rows,currency,disabled,onBusy,approve,refresh}:{rows:ReviewRow[];currency:string;disabled:boolean;onBusy:(busy:boolean)=>void;approve:(id:string,type:string,reason:string)=>Promise<void>;refresh:(notice:string)=>Promise<void>}){
 const [open,setOpen]=useState(false),[selected,setSelected]=useState<string[]>([]),[types,setTypes]=useState<Record<string,string>>({}),[reason,setReason]=useState(""),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[error,setError]=useState("");
 const running=useRef(false),alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 const available=rows.filter(r=>r.disposition==="candidate"&&!r.transactionId&&!r.approvedType);
 const chosen=available.filter(r=>selected.includes(r.rawId));
 const typeFor=(r:ReviewRow)=>types[r.rawId]??suggestEconomicType(r.description,r.amount)?.type??"";
 const ready=chosen.length>0&&chosen.every(r=>approvalTypeSchema.safeParse(typeFor(r)).success)&&reason.trim().length>=3&&confirmed;
 async function submit(){
  if(disabled||running.current||!ready)return;running.current=true;setBusy(true);onBusy(true);setError("");setConfirmed(false);let completed=0,stopReason="";
  try{
   for(const r of chosen){if(!alive.current)break;setStatus("Approving "+(completed+1)+" of "+chosen.length+"…");try{await approve(r.rawId,typeFor(r),reason.trim());completed++;setSelected(old=>old.filter(id=>id!==r.rawId))}catch(e){stopReason="Stopped at "+(r.description??"source row")+": "+(e as Error).message+". Resolve this row individually before retrying.";setError(stopReason);break}}
  }finally{
   if(alive.current){setStatus(completed+" of "+chosen.length+" selected rows acknowledged by the server. Remaining rows were not submitted after a failure. Check the refreshed ledger before retrying.");try{await refresh(completed+" of "+chosen.length+" selected rows acknowledged. "+stopReason)}catch{setError(old=>old+" Could not refresh ledger; reopen the document before retrying.");setSelected([])}setBusy(false);onBusy(false)}
   running.current=false;
  }
 }
 if(!available.length&&!status&&!busy)return null;
 return <div className="panel mapping-form" aria-label="Bulk statement review">
  <div className="report-heading"><div><h3>Review several transactions together</h3><p className="muted">Only select rows you checked against the original. Suggestions are not automatic decisions.</p></div><button type="button" className="secondary" disabled={busy||disabled} onClick={()=>setOpen(v=>!v)}>{open?"Close bulk review":"Open bulk review"}</button></div>
  {open&&<><p>Current page only. Transfers, ambiguous credits and reversals need your own decision. Existing duplicate and balance protections apply to every approval.</p>
   <div className="table-scroll"><table><thead><tr><th>Reviewed</th><th>Transaction</th><th>Economic type</th></tr></thead><tbody>{available.map(r=><tr key={r.rawId}><td><input type="checkbox" aria-label={"Select "+r.description} disabled={busy||disabled} checked={selected.includes(r.rawId)} onChange={e=>{setConfirmed(false);setSelected(old=>e.target.checked?[...old,r.rawId]:old.filter(id=>id!==r.rawId))}}/></td><td>{r.date} · {r.description}<br/>{currency} {r.amount}</td><td className="suggestion-cell"><select data-suggestion={suggestionState(typeFor(r),suggestEconomicType(r.description,r.amount)?.type)} aria-label={"Type for "+r.description} disabled={busy||disabled} value={typeFor(r)} onChange={e=>{setConfirmed(false);setTypes(old=>({...old,[r.rawId]:e.target.value}))}}><option value="">Choose type</option>{approvalTypeSchema.options.map(t=><option key={t}>{t}</option>)}</select>{suggestEconomicType(r.description,r.amount)?<div><SuggestionLabel>{typeFor(r)===suggestEconomicType(r.description,r.amount)?.type?"Suggested — verify":"Suggestion: "+suggestEconomicType(r.description,r.amount)?.type.replaceAll("_"," ")}</SuggestionLabel></div>:<div><SuggestionLabel review>Manual decision needed</SuggestionLabel></div>}</td></tr>)}</tbody></table></div>
   <label>Shared audit reason<input value={reason} disabled={busy||disabled} maxLength={300} onChange={e=>{setReason(e.target.value);setConfirmed(false)}} placeholder="Describe how you verified the selected rows"/></label>
   <label className="checkbox-label"><input type="checkbox" checked={confirmed} disabled={busy||disabled||!chosen.length} onChange={e=>setConfirmed(e.target.checked)}/> I verified the selected rows, amounts and economic types against the original statement.</label>
   <button type="button" className="primary" disabled={busy||disabled||!ready} onClick={()=>void submit()}>{busy?"Approving selected rows…":"Approve "+chosen.length+" reviewed rows"}</button></>}
  {status&&<p role="status">{status}</p>}{error&&<p role="alert">{error}</p>}
 </div>;
}
