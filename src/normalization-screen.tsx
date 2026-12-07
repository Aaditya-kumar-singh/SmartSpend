import {apiFetch} from "./auth-client";
import {useEffect,useMemo,useRef,useState} from "react";
import {findHeader,suggestMapping} from "../shared/mapping";
import {approvalTypeSchema,normalizeRow,type Account,type MappingConfig} from "../shared/normalization";
import {CURRENCY_EXPONENTS} from "../shared/money";
import type {Preview} from "./import-client";
import {OverlapReview,ReversalReview} from "./reconciliation-screen";

type Balance={status:string;reason:string;total:number;invalid:number;candidates:number;net:string;currency:string;runningMismatch:number;opening:string|null;closing:string|null;calculatedClosing:string|null};
type Row={rawId:string;disposition:string;date:string|null;description:string|null;amount:string|null;balance:string|null;reason:string|null;transactionId:string|null;approvedType:string|null;source:{cells:string[]}};
type Result={version:number;state:string;currency:string;balance:Balance|null;rows:Row[];next:number|null};
type Saved={version:number;state:string;config:MappingConfig;balance:Balance|null};

async function api<T>(path:string,body?:unknown):Promise<T>{
 const res=await apiFetch("/api/v1/ledger"+path,{method:body===undefined?"GET":"POST",headers:body===undefined?{}:{"Content-Type":"application/json","X-SmartSpend-Request":"1"},body:body===undefined?undefined:JSON.stringify(body),cache:"no-store"});
 if(!res.ok){const error=await res.json().catch(()=>({})) as {message?:string;code?:string};throw Error(error.message??error.code??"Request failed")}
 return res.json();
}

const initial=(p:Preview):MappingConfig=>{
 const found=findHeader(p.rows),head=found?p.rows.find(r=>r===found.row):undefined,m=head?suggestMapping(head.cells):null;
 return {accountId:"",headerId:head?.id??"",date:m?.date??-1,description:m?.description??-1,mode:m?.debit!==undefined?"split":m?.direction!==undefined?"direction":"signed",debit:m?.debit,credit:m?.credit,amount:m?.amount,direction:m?.direction,reference:m?.reference,balance:m?.balance,dateOrder:"ISO",grouping:"indian",signedConvention:"outflow-negative",order:"oldest-first"};
};

function RowApproval({row,disabled,onApprove}:{row:Row;disabled:boolean;onApprove:(type:string,reason:string)=>Promise<void>}){
 const [type,setType]=useState(""),[reason,setReason]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 if(row.transactionId)return <span className="status-badge" data-kind="verified">Approved · {row.approvedType?.replaceAll("_"," ")}</span>;
 if(row.approvedType==="pending reversal")return <span className="status-badge" data-kind="pending">Pending reversal — link original again.</span>;
 if(row.disposition!=="candidate")return <span className="status-badge" data-kind={row.disposition==="metadata"?"neutral":"blocked"}>{row.disposition==="metadata"?"Metadata":"Needs review"}</span>;
 return <form className="approval-form" onSubmit={async e=>{e.preventDefault();setBusy(true);setError("");try{await onApprove(type,reason)}catch(e){setError(e instanceof Error?e.message:"Approval failed")}finally{setBusy(false)}}}>
  <label>Economic type<select value={type} required disabled={busy||disabled} onChange={e=>setType(e.target.value)}><option value="">Select type</option>{approvalTypeSchema.options.map(t=><option key={t} value={t}>{t.replaceAll("_"," ")}</option>)}</select></label>
  <label>Review reason<input value={reason} minLength={3} maxLength={300} required disabled={busy||disabled} onChange={e=>setReason(e.target.value)} placeholder="Reason for approval"/></label>
  <div className="reason-presets" aria-label="Quick approval reason presets">
   {["Verified statement line","Confirmed business spend","Confirmed personal expense"].map(p=><button type="button" key={p} className="preset-chip" disabled={busy||disabled} onClick={()=>setReason(p)}>{p}</button>)}
  </div>
  <button className="primary" disabled={busy||disabled||!type||reason.trim().length<3}>Approve row</button>{error&&<p role="alert" className="error">{error}</p>}
 </form>;
}

export function NormalizationScreen({source,onChange}:{source:Preview;onChange:()=>Promise<void>}){
 const path="/documents/"+source.document.id;
 const [accounts,setAccounts]=useState<Account[]>([]),[config,setConfig]=useState<MappingConfig>(()=>initial(source)),[saved,setSaved]=useState<Saved|null>(null),[result,setResult]=useState<Result|null>(null),[offset,setOffset]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(""),[progress,setProgress]=useState(""),[editing,setEditing]=useState(false);
 const [accountModalOpen,setAccountModalOpen]=useState(false);
 const accountDialog=useRef<HTMLDialogElement>(null);
 const [name,setName]=useState(""),[institution,setInstitution]=useState(""),[currency,setCurrency]=useState(""),[accountType,setAccountType]=useState("bank"),[owned,setOwned]=useState(false);

 async function loadRows(at=0){const r=await api<Result>(path+"/normalized?offset="+at);setResult(r);setOffset(at)}
 async function load(){
  const [a,m]=await Promise.all([api<{accounts:Account[]}>("/accounts"),api<{mapping:Saved|null}>(path+"/mapping")]);setAccounts(a.accounts);setSaved(m.mapping);
  if(m.mapping){setConfig(m.mapping.config);await loadRows()}
 }

 useEffect(()=>{void load().catch(e=>setError(e.message))},[source.document.id]);

 useEffect(()=>{
  const el=accountDialog.current;
  if(!el)return;
  if(accountModalOpen&&!el.open)el.showModal();
  else if(!accountModalOpen&&el.open)el.close();
 },[accountModalOpen]);

 function change<K extends keyof MappingConfig>(k:K,v:MappingConfig[K]){setConfig(old=>({...old,[k]:v}))}
 const head=source.rows.find(r=>r.id===config.headerId);
 const columns=head?.cells??[];
 const selectedAccount=accounts.find(a=>a.id===config.accountId);

 const samplePreview=useMemo(()=>{
  if(!head||!selectedAccount||config.date<0||config.description<0)return [];
  const headerIdx=source.rows.findIndex(r=>r.id===head.id);
  const candidates=source.rows.slice(Math.max(0,headerIdx+1),headerIdx+6);
  return candidates.slice(0,3).map(row=>({
   id:row.id,
   parsed:normalizeRow(row,head,config,selectedAccount.currency)
  }));
 },[head,selectedAccount,config,source.rows]);

 async function createAccount(){
  setBusy(true);setError("");
  try{
   const a=await api<{account:Account}>("/accounts",{id:crypto.randomUUID(),name,institution,type:accountType,currency,ownerConfirmed:owned});
   setAccounts(old=>[...old,a.account]);
   change("accountId",a.account.id);
   setName("");setInstitution("");setOwned(false);
   setAccountModalOpen(false);
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 async function normalize(version:number){
  let n=0;while(n<1001){
   const r=await api<{done:boolean;processed?:number}>(path+"/normalize",{version});
   if(r.done){setProgress("Normalization complete. Review each row before approval.");await load();await onChange();return}
   n++;setProgress("Normalizing source records — batch "+n);
  }throw Error("Normalization batch limit reached; resume from the saved mapping.");
 }

 async function run(newMapping:boolean){
  setBusy(true);setError("");try{
   let version=saved?.version;
   if(newMapping){
    const r=await api<{version:number}>(path+"/mapping",{revision:source.document.revision,config});version=r.version;setEditing(false);
   }
   if(!version)throw Error("Confirm mapping first");await normalize(version);
  }catch(e){setError((e as Error).message);await load().catch(()=>{})}finally{setBusy(false)}
 }

 const mappingLocked=["partially_committed","committed"].includes(source.document.status);
 const selectColumn=(key:"date"|"description"|"debit"|"credit"|"amount"|"direction"|"reference"|"balance",label:string,optional=false)=><label>{label}<select value={config[key]===-1?"":config[key]??""} required={!optional} onChange={e=>change(key,e.target.value===""?undefined:Number(e.target.value))}><option value="">{optional?"Not supplied":"Select column"}</option>{columns.map((v,i)=><option value={i} key={i}>{i+1}. {v||"(empty)"}</option>)}</select></label>;

 return <section className="normalization-section" aria-label="Financial normalization">
  <h2>Confirm financial mapping</h2>
  <p className="muted">Select the actual account, date format and transaction direction. A positive credit is not automatically income.</p>
  {!saved&&!findHeader(source.rows)&&<p role="note" className="mapping-note">No supported statement layout detected. Choose a genuine header and columns manually only if this is a financial statement. Otherwise discard the document; no transactions will be created automatically.</p>}
  {error&&<p role="alert" className="error">{error}</p>}
  {progress&&<p role="status">{progress}</p>}

  <dialog ref={accountDialog} className="quick-dialog" aria-labelledby="create-account-title" onClose={()=>setAccountModalOpen(false)} onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();setAccountModalOpen(false)}}}>
   <div className="quick-heading"><h3 id="create-account-title">Create an account</h3><button type="button" className="text-action" onClick={()=>setAccountModalOpen(false)}>Close</button></div>
   {error&&<p role="alert" className="error">{error}</p>}<form className="mapping-form" onSubmit={e=>{e.preventDefault();if(!busy)void createAccount()}}>
    <div className="mapping-grid">
     <label>Account name<input required value={name} onChange={e=>setName(e.target.value)}/></label>
     <label>Institution<input required value={institution} onChange={e=>setInstitution(e.target.value)}/></label>
     <label>Account type<select value={accountType} onChange={e=>setAccountType(e.target.value)}>{["bank","card","cash","wallet","gateway"].map(v=><option key={v}>{v}</option>)}</select></label>
     <label>Account currency<select required value={currency} onChange={e=>setCurrency(e.target.value)}><option value="">Select currency</option>{Object.keys(CURRENCY_EXPONENTS).map(v=><option key={v}>{v}</option>)}</select></label>
    </div>
    <label className="checkbox-label"><input type="checkbox" required checked={owned} onChange={e=>setOwned(e.target.checked)}/> I confirm this account belongs to this workspace.</label>
    <div className="document-actions"><button type="button" className="secondary" onClick={()=>setAccountModalOpen(false)}>Cancel</button><button className="primary" disabled={busy}>Create account</button></div>
   </form>
  </dialog>

  {(!saved||editing)&&<div className="panel">
   <form className="mapping-form" onSubmit={e=>{e.preventDefault();void run(true)}}>
    <div className="report-heading"><h3>Statement columns</h3><button type="button" className="secondary" onClick={()=>setAccountModalOpen(true)}>+ New account</button></div>
    <div className="mapping-grid">
     <label>Statement account<select aria-label="Statement account" value={config.accountId} required onChange={e=>change("accountId",e.target.value)}><option value="">Select account</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</select></label>
     <label>Header row<select required value={config.headerId} onChange={e=>{const r=source.rows.find(r=>r.id===e.target.value);if(r){const m=suggestMapping(r.cells);setConfig(old=>({...old,headerId:r.id,date:m?.date??-1,description:m?.description??-1,mode:m?.debit!==undefined?"split":m?.direction!==undefined?"direction":"signed",debit:m?.debit,credit:m?.credit,amount:m?.amount,direction:m?.direction,reference:m?.reference,balance:m?.balance}))}}}><option value="">Select actual statement header</option>{source.rows.map((r,i)=><option key={r.id} value={r.id}>{i+1}: {r.cells.join(" | ").slice(0,180)}</option>)}</select></label>
     {selectColumn("date","Date column")}{selectColumn("description","Description column")}
     <label>Amount layout<select value={config.mode} onChange={e=>change("mode",e.target.value as MappingConfig["mode"])}><option value="split">Separate debit and credit</option><option value="signed">Signed amount</option><option value="direction">Amount and DR/CR</option></select></label>
     {config.mode==="split"?<>{selectColumn("debit","Debit column")}{selectColumn("credit","Credit column")}</>:<>{selectColumn("amount","Amount column")}{config.mode==="direction"?selectColumn("direction","DR/CR column"):<label>Signed amount convention<select value={config.signedConvention} onChange={e=>change("signedConvention",e.target.value as MappingConfig["signedConvention"])}><option value="outflow-negative">Negative = outflow</option><option value="outflow-positive">Positive = outflow</option></select></label>}</>}
     {selectColumn("reference","Reference column",true)}{selectColumn("balance","Running balance column",true)}
     <label>Date format<select value={config.dateOrder} onChange={e=>change("dateOrder",e.target.value as MappingConfig["dateOrder"])}>{["ISO","DMY","MDY","EXCEL1900","EXCEL1904"].map(v=><option key={v}>{v}</option>)}</select></label>
     <label>Thousands grouping<select value={config.grouping} onChange={e=>change("grouping",e.target.value as MappingConfig["grouping"])}><option value="indian">Indian</option><option value="western">Western</option><option value="none">None</option></select></label>
     <label>Source order<select value={config.order} onChange={e=>change("order",e.target.value as MappingConfig["order"])}><option value="oldest-first">Oldest first</option><option value="newest-first">Newest first</option></select></label>
     <label>Opening balance (optional)<input value={config.opening??""} onChange={e=>change("opening",e.target.value||undefined)}/></label>
     <label>Closing balance (optional)<input value={config.closing??""} onChange={e=>change("closing",e.target.value||undefined)}/></label>
    </div>

    {samplePreview.length>0&&<div className="live-parse-preview" aria-label="Live mapping preview">
     <strong>Live sample parse ({selectedAccount?.currency})</strong>
     <div className="table-scroll"><table><thead><tr><th>Parsed date</th><th>Description</th><th>Signed amount</th><th>Status</th></tr></thead><tbody>
      {samplePreview.map(item=><tr key={item.id}><td>{item.parsed.date??"—"}</td><td>{item.parsed.description??item.parsed.reason??"—"}</td><td className="money">{item.parsed.amount?selectedAccount?.currency+" "+item.parsed.amount:"—"}</td><td><span className="status-badge" data-kind={item.parsed.disposition==="candidate"?"pending":item.parsed.disposition==="metadata"?"neutral":"blocked"}>{item.parsed.disposition}</span></td></tr>)}
     </tbody></table></div>
    </div>}

    <p className="muted">For credit cards, use the outstanding liability balance. Rows before the header and other worksheets are excluded as metadata. Verify the selected scope.</p>
    <button className="primary" disabled={busy||!config.accountId||!head||!(config.date>=0)||!(config.description>=0)}>Confirm and normalize</button>
   </form>
  </div>}

  {saved&&!editing&&<div className="panel"><div className="report-heading"><p>Mapping version {saved.version} · <span className="status-badge" data-kind={saved.state==="ready"?"verified":"pending"}>{saved.state}</span></p><div className="document-actions">{saved.state==="normalizing"&&<button className="secondary" disabled={busy} onClick={()=>void run(false)}>Resume normalization</button>}{!mappingLocked&&saved.version<5&&<button className="secondary" disabled={busy} onClick={()=>setEditing(true)}>Revise mapping</button>}</div></div></div>}

  {result&&<section className="normalized-review" aria-label="Normalized transactions">
   {result.balance&&<div className="panel balance-panel">
    <div className="report-heading"><h3>Statement balance: {result.balance.status}</h3><span className="status-badge" data-kind={result.balance.status==="passed"?"verified":result.balance.status==="unavailable"?"neutral":"blocked"}>{result.balance.status}</span></div>
    <p>{result.balance.reason}</p>
    <p>Source rows: {result.balance.total} · Candidates: {result.balance.candidates} · Invalid: {result.balance.invalid}</p>
    <p>Net account movement: {result.balance.currency} {result.balance.net}</p>
    {result.balance.opening!==null&&<p>Opening {result.balance.opening} · Expected closing {result.balance.calculatedClosing} · Reported closing {result.balance.closing}</p>}
    <p className="muted">A passing balance check is not proof of perfect extraction.</p>
   </div>}
   <div className="table-scroll" tabIndex={0} role="region" aria-label="Normalized transaction table"><table><thead><tr><th>Source evidence</th><th>Date / description</th><th>Amount</th><th>Review</th></tr></thead><tbody>{result.rows.map(r=><tr key={r.rawId}><td>{r.source.cells.join(" | ")}</td><td>{r.date??"—"}<br/>{r.description??r.reason??"—"}</td><td className="money">{r.amount===null?"—":result.currency+" "+r.amount}</td><td><RowApproval row={r} disabled={busy||result.state!=="ready"||!["passed","unavailable"].includes(result.balance?.status??"")} onApprove={async(type,reason)=>{await api(path+"/approve",{version:result.version,rawId:r.rawId,type,reason});await loadRows(offset);await onChange()}}/>{r.disposition==="candidate"&&!r.transactionId&&result.state==="ready"&&<><OverlapReview documentId={source.document.id} rawId={r.rawId} onChange={async()=>{await loadRows(offset);await onChange()}}/><ReversalReview documentId={source.document.id} rawId={r.rawId} onChange={async()=>{await loadRows(offset);await onChange()}}/></>}</td></tr>)}</tbody></table></div>
   <div className="document-actions">{offset>0&&<button className="secondary" onClick={()=>void loadRows(Math.max(0,offset-25)).catch(e=>setError(e.message))}>Previous</button>}{result.next!==null&&<button className="secondary" onClick={()=>void loadRows(result.next!).catch(e=>setError(e.message))}>Next normalized page</button>}</div>
  </section>}
 </section>;
}

export function LedgerList({refreshKey}:{refreshKey:number}){
 const [rows,setRows]=useState<{id:string;transaction_date:string;description:string;amount:string;currency:string;type:string;account_name:string}[]>([]),[error,setError]=useState(""),[offset,setOffset]=useState(0),[next,setNext]=useState<number|null>(null);
 useEffect(()=>{void api<{transactions:typeof rows;next:number|null}>("/transactions?offset="+offset).then(r=>{setRows(r.transactions);setNext(r.next);setError("")}).catch(e=>setError(e.message))},[refreshKey,offset]);
 return <section className="preview-section" aria-label="Approved ledger"><h2>Approved ledger</h2><p className="muted">Only explicitly approved canonical transactions appear here. Duplicate source links do not create extra ledger entries.</p>{error&&<p role="alert">{error}</p>}{rows.length?<div className="table-scroll" tabIndex={0} role="region" aria-label="Approved ledger table"><table><thead><tr><th>Date</th><th>Description</th><th>Account</th><th>Type</th><th>Amount</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.transaction_date}</td><td>{r.description}</td><td>{r.account_name}</td><td>{r.type.replaceAll("_"," ")}</td><td className="money">{r.currency} {r.amount}</td></tr>)}</tbody></table></div>:<p className="muted">No approved transactions.</p>}{offset>0&&<button className="secondary" onClick={()=>setOffset(Math.max(0,offset-50))}>Previous ledger page</button>}{next!==null&&<button className="secondary" onClick={()=>setOffset(next)}>Next ledger page</button>}</section>;
}
