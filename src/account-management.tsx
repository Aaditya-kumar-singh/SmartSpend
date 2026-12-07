import {useEffect,useRef,useState,type FormEvent} from "react";
import {apiFetch} from "./auth-client";
import {accountSchema,type Account} from "../shared/normalization";
import {CURRENCY_EXPONENTS} from "../shared/money";
import {usePreferences} from "./preferences";

const types=[["bank","Bank account"],["card","Credit card"],["cash","Cash"],["wallet","Wallet"],["gateway","Payment gateway"]] as const;
const typeLabel=(type:string)=>types.find(([key])=>key===type)?.[1]??type;

async function accountRequest<T>(method:"GET"|"POST",body?:unknown,signal?:AbortSignal):Promise<T>{
 const r=await apiFetch("/api/v1/ledger/accounts",{method,signal,headers:method==="POST"?{"Content-Type":"application/json","X-SmartSpend-Request":"1"}:undefined,body:body===undefined?undefined:JSON.stringify(body)});
 if(!r.ok){
  const code=(await r.json().catch(()=>({})) as {code?:string})?.code;
  throw Error(code==="INVALID_ACCOUNT"?"Check the account fields and confirm ownership.":code==="ACCOUNT_CONFLICT"?"This request conflicts with an existing account. Close the form and refresh the list before trying again.":r.status===401?"Sign in again to continue.":"Account request failed. Refresh or retry before creating another account.");
 }
 return r.json();
}

export function CreateAccountDialog({onClose,onCreated}:{onClose:()=>void;onCreated:(account:Account)=>void}){
 const dialog=useRef<HTMLDialogElement>(null),running=useRef(false),alive=useRef(false),id=useRef("");
 const defaults=usePreferences();
 const [name,setName]=useState(""),[institution,setInstitution]=useState(""),[type,setType]=useState("bank"),[currency,setCurrency]=useState<string>(defaults.currency),[last4,setLast4]=useState(""),[owned,setOwned]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{alive.current=true;const el=dialog.current,previous=document.activeElement as HTMLElement|null;if(el&&!el.open)el.showModal();return()=>{alive.current=false;if(el?.open)el.close();if(previous?.isConnected)previous.focus()}},[]);
 const close=()=>{if(!running.current)onClose()};
 async function submit(e:FormEvent){
  e.preventDefault();if(running.current)return;
  const parsed=accountSchema.safeParse({name,institution,type,currency,...(last4?{maskedIdentifier:last4}:{}),ownerConfirmed:owned});
  if(!parsed.success){setError("Enter a valid account name, institution, type and currency, then confirm ownership. Last four digits are optional.");return}
  // A retry within this dialog reuses the same ID; the backend returns the same account for identical requests.
  id.current ||= crypto.randomUUID();running.current=true;setBusy(true);setError("");
  try{const {account}=await accountRequest<{account:Account}>("POST",{...parsed.data,id:id.current});if(alive.current)onCreated(account)}
  catch(e){if(alive.current)setError(e instanceof Error?e.message:"Account creation failed. Retry the same request.")}
  finally{running.current=false;if(alive.current)setBusy(false)}
 }
 return <dialog ref={dialog} className="quick-dialog account-dialog" aria-labelledby="create-account-title" onCancel={e=>{e.preventDefault();close()}}>
  <div className="quick-heading"><h3 id="create-account-title">Create an account</h3><button type="button" className="text-action" disabled={busy} onClick={close}>Close</button></div>
  <p className="muted">Create a statement account, not a bank connection. Use a descriptive name and synthetic details during the pilot.</p>
  {error&&<p role="alert" className="error">{error}</p>}
  <form className="mapping-form" onSubmit={submit}>
   <div className="mapping-grid">
    <label>Account name<input autoFocus required maxLength={80} value={name} onChange={e=>setName(e.target.value)} disabled={busy} placeholder="e.g. Savings account"/></label>
    <label>Institution<input required maxLength={80} value={institution} onChange={e=>setInstitution(e.target.value)} disabled={busy} placeholder="e.g. Sample Bank"/></label>
    <label>Account type<select aria-label="Account type" value={type} onChange={e=>setType(e.target.value)} disabled={busy}>{types.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
    <label>Account currency<select aria-label="Account currency" required value={currency} onChange={e=>setCurrency(e.target.value)} disabled={busy}>{Object.keys(CURRENCY_EXPONENTS).map(v=><option key={v}>{v}</option>)}</select></label>
    <label>Last four digits (optional)<input aria-label="Last four digits (optional)" type="text" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" value={last4} onChange={e=>setLast4(e.target.value)} disabled={busy}/><small className="muted">Never enter the full account or card number.</small></label>
   </div>
   <label className="checkbox-label"><input type="checkbox" required checked={owned} onChange={e=>setOwned(e.target.checked)} disabled={busy}/> I confirm this account belongs to this workspace.</label>
   <div className="document-actions"><button type="button" className="secondary" disabled={busy} onClick={close}>Cancel</button><button className="primary" disabled={busy}>{busy?"Creating account…":"Create account"}</button></div>
  </form>
 </dialog>
}

export function AccountsScreen({refreshKey,onChanged,sessionMode}:{refreshKey:number;onChanged:()=>void;sessionMode:"local"|"access"|"demo"|"supabase"|null}){
 const [accounts,setAccounts]=useState<Account[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState(""),[open,setOpen]=useState(false),[attempt,setAttempt]=useState(0),[q,setQ]=useState(""),[type,setType]=useState(""),[currency,setCurrency]=useState("");
 useEffect(()=>{const a=new AbortController();setLoading(true);setError("");void accountRequest<{accounts:Account[]}>("GET",undefined,a.signal).then(r=>{if(!a.signal.aborted)setAccounts(r.accounts)}).catch(e=>{if(!a.signal.aborted)setError(e.message)}).finally(()=>{if(!a.signal.aborted)setLoading(false)});return()=>a.abort()},[refreshKey,attempt]);
 const query=q.trim().toLocaleLowerCase(),visible=accounts.filter(a=>(!type||a.type===type)&&(!currency||a.currency===currency)&&(!query||[a.name,a.institution,a.masked_identifier].some(v=>v?.toLocaleLowerCase().includes(query))));
 const created=(account:Account)=>{setAccounts(old=>[...old.filter(a=>a.id!==account.id),account]);setOpen(false);setQ("");setType("");setCurrency("");setNotice("Account created. You can now select it during document mapping.");setError("");onChanged()};
 return <section className="report-screen accounts-screen" aria-label="Account overview"><div className="panel">
  <div className="report-heading"><div><h2>Statement accounts</h2><p className="muted">Create and manage the accounts used to map imported statements. Statement coverage does not imply a current balance.</p></div><button className="primary" type="button" onClick={()=>{setNotice("");setOpen(true)}} disabled={loading||!!error||sessionMode==="demo"}>+ Add account</button></div>
  {sessionMode==="demo"&&<p className="muted">Account creation is disabled on this shared evaluator screen. Use the authenticated application or a local copy.</p>}
  {notice&&<p role="status">{notice}</p>}
  {error?<div role="alert" className="error"><p>{error}</p><button className="secondary" type="button" onClick={()=>setAttempt(n=>n+1)}>Retry accounts</button></div>:loading?<p role="status">Loading accounts…</p>:<>
   {accounts.length>0&&<><div className="filter-bar account-filters">
    <label>Search accounts<input type="search" value={q} onChange={e=>setQ(e.target.value)} maxLength={80} placeholder="Name, institution or last four digits"/></label>
    <label>Filter by type<select value={type} onChange={e=>setType(e.target.value)}><option value="">All types</option>{types.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>Filter by currency<select value={currency} onChange={e=>setCurrency(e.target.value)}><option value="">All currencies</option>{[...new Set(accounts.map(a=>a.currency))].sort().map(c=><option key={c}>{c}</option>)}</select></label>
   </div><p className="muted">{visible.length} of {accounts.length} loaded accounts{accounts.length===200?" (list limited to 200)":""}</p></>}
   {visible.map(a=><div className="document-row" key={a.id}><div className="document-name"><strong>{a.name}</strong><span className="muted">{[a.institution,typeLabel(a.type),a.currency,a.masked_identifier?"•••• "+a.masked_identifier.slice(-4):""].filter(Boolean).join(" · ")}</span></div><a className="secondary" href="#documents">Import statement</a></div>)}
   {!accounts.length?<div className="rich-empty"><h3>No accounts yet</h3><p className="muted">Add your first statement account, or create one while mapping an imported document.</p><a href="#documents">Import a statement instead</a></div>:!visible.length?<div className="rich-empty"><p>No accounts match these filters.</p><button type="button" className="secondary" onClick={()=>{setQ("");setType("");setCurrency("")}}>Clear filters</button></div>:null}
  </>}
  </div>{open&&<CreateAccountDialog onClose={()=>setOpen(false)} onCreated={created}/>}</section>
}
