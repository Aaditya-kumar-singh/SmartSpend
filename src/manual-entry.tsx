import {useRef,useState} from "react";
import {CURRENCY_EXPONENTS} from "../shared/money";
import {manualEntryCsv} from "../shared/manual-entry";
import {usePreferences} from "./preferences";
export function ManualEntryForm({disabled,onImport}:{disabled:boolean;onImport:(file:File)=>Promise<void>}){
 const prefs=usePreferences(),[date,setDate]=useState(new Date().toLocaleDateString("en-CA")),[description,setDescription]=useState(""),[amount,setAmount]=useState(""),[direction,setDirection]=useState<"expense"|"income">("expense"),[currency,setCurrency]=useState<string>(prefs.currency),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const draft=useRef<{key:string;id:string}|null>(null),running=useRef(false);
 async function submit(){
  if(disabled||running.current)return;setError("");
  const key=JSON.stringify([date,description,amount,direction,currency]);if(!draft.current||draft.current.key!==key)draft.current={key,id:crypto.randomUUID()};
  let csv:string;try{csv=manualEntryCsv({date,description,amount,direction,currency,reference:draft.current.id})}catch(e){setError((e as Error).message);return}
  running.current=true;setBusy(true);
  try{await onImport(new File([csv],"manual-entry-"+draft.current.id+".csv",{type:"text/csv"}))}
  catch(e){setError((e as Error).message)}finally{running.current=false;setBusy(false)}
 }
 return <details className="panel"><summary><strong>Record a manual transaction</strong></summary><p className="muted">Creates a clearly labeled user-entered CSV source, not bank-issued evidence. Choose a matching-currency account in mapping and review the transaction before approval. Repeating this unchanged draft reuses its source reference.</p>
 <form className="mapping-form" onSubmit={e=>{e.preventDefault();void submit()}}><div className="mapping-grid">
 <label>Manual transaction date<input type="date" required disabled={busy||disabled} value={date} onChange={e=>setDate(e.target.value)}/></label>
 <label>Manual description<input required maxLength={300} disabled={busy||disabled} value={description} onChange={e=>setDescription(e.target.value)}/></label>
 <label>Manual amount<input required inputMode="decimal" disabled={busy||disabled} value={amount} onChange={e=>setAmount(e.target.value)}/></label>
 <label>Direction<select value={direction} disabled={busy||disabled} onChange={e=>setDirection(e.target.value as "expense"|"income")}><option value="expense">Expense</option><option value="income">Income</option></select></label>
 <label>Manual entry currency<select value={currency} disabled={busy||disabled} onChange={e=>setCurrency(e.target.value)}>{Object.keys(CURRENCY_EXPONENTS).map(c=><option key={c}>{c}</option>)}</select></label></div>
 {error&&<p role="alert" className="error">{error}</p>}<div className="document-actions"><button className="primary" disabled={busy||disabled}>{busy?"Staging manual entry…":"Stage manual entry"}</button><button type="button" className="secondary" disabled={busy||disabled} onClick={()=>{draft.current=null;setDescription("");setAmount("");setError("")}}>New draft</button></div>
 </form></details>
}
