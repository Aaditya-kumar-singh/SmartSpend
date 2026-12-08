import {apiFetch} from "./auth-client";
import {useEffect,useMemo,useState} from "react";
import {findHeader,suggestMapping} from "../shared/mapping";
import {mappingProblems,mappingErrorMessage} from "./mapping-validation";
import {formatLocator} from "./workspace-state";
import "./mapping-validation.css";
import {LoadingState} from "./workspace-guide";
import {suggestStatementSettings,suggestEconomicType,reversalHint} from "./statement-guidance";
import {BulkStatementReview} from "./bulk-statement-review";
import {SuggestionNote,SuggestedField,suggestionState} from "./suggestion-ui";
import {approvalTypeSchema,normalizeRow,type VersionedAccount,type MappingConfig} from "../shared/normalization";
import {CreateAccountDialog} from "./account-management";
import {loadAccounts} from "./account-list";
import type {Preview} from "./import-client";
import {OverlapReview,ReversalReview} from "./reconciliation-screen";

type Balance={status:string;reason:string;total:number;invalid:number;candidates:number;net:string;currency:string;runningMismatch:number;opening:string|null;closing:string|null;calculatedClosing:string|null;diagnosticCount?:number;diagnostics?:{locator:unknown;actual:string|null;expected:string|null;reason:string}[]};
type Row={rawId:string;disposition:string;date:string|null;description:string|null;amount:string|null;balance:string|null;reason:string|null;transactionId:string|null;approvedType:string|null;source:{cells:string[]}};
type Result={version:number;state:string;currency:string;balance:Balance|null;rows:Row[];next:number|null};
type Saved={version:number;state:string;config:MappingConfig;balance:Balance|null};

async function api<T>(path:string,body?:unknown):Promise<T>{
 const res=await apiFetch("/api/v1/ledger"+path,{method:body===undefined?"GET":"POST",headers:body===undefined?{}:{"Content-Type":"application/json","X-SmartSpend-Request":"1"},body:body===undefined?undefined:JSON.stringify(body),cache:"no-store"});
 if(!res.ok){const error=await res.json().catch(()=>({})) as {message?:string;code?:string};throw Error(mappingErrorMessage(error.code,error.message??(error.code?undefined:"Request failed")))}
 return res.json();
}

const initial=(p:Preview):MappingConfig=>{
 const found=findHeader(p.rows),head=found?p.rows.find(r=>r===found.row):undefined,m=head?suggestMapping(head.cells):null;
 return {accountId:"",headerId:head?.id??"",date:m?.date??-1,description:m?.description??-1,mode:m?.debit!==undefined?"split":m?.direction!==undefined?"direction":"signed",debit:m?.debit,credit:m?.credit,amount:m?.amount,direction:m?.direction,reference:m?.reference,balance:m?.balance,dateOrder:"ISO",grouping:"indian",signedConvention:"outflow-negative",order:"oldest-first"};
};

function RowApproval({row,disabled,onApprove}:{row:Row;disabled:boolean;onApprove:(type:string,reason:string)=>Promise<void>}){
 const suggestion=suggestEconomicType(row.description,row.amount);
 const [type,setType]=useState(suggestion?.type??""),[reason,setReason]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 if(row.transactionId)return <span className="status-badge" data-kind="verified">Approved · {row.approvedType?.replaceAll("_"," ")}</span>;
 if(row.approvedType==="pending reversal")return <span className="status-badge" data-kind="pending">Pending reversal — link original again.</span>;
 if(row.disposition!=="candidate")return <span className="status-badge" data-kind={row.disposition==="metadata"?"neutral":"blocked"}>{row.disposition==="metadata"?"Metadata":"Needs review"}</span>;
 return <form className="approval-form" onSubmit={async e=>{e.preventDefault();if(disabled||busy||!type||reason.trim().length<3)return;setBusy(true);setError("");try{await onApprove(type,reason)}catch(e){setError(e instanceof Error?e.message:"Approval failed")}finally{setBusy(false)}}}>
  <label data-suggestion={suggestionState(type,suggestion?.type)}>Economic type<SuggestedField state={suggestionState(type,suggestion?.type)}/><select value={type} required disabled={busy||disabled} onChange={e=>setType(e.target.value)}><option value="">Select type</option>{approvalTypeSchema.options.map(t=><option key={t} value={t}>{t.replaceAll("_"," ")}</option>)}</select></label>
  {suggestion?<SuggestionNote title={"Suggested type: "+suggestion.type.replaceAll("_"," ")}>{suggestion.note}. {type!==suggestion.type?"You selected a different type. Verify your choice.":"Confirm against the original before approving."}</SuggestionNote>:<SuggestionNote title="Manual decision needed" review>Not enough evidence to suggest a type.</SuggestionNote>}
  <label>Review reason<input value={reason} minLength={3} maxLength={300} required disabled={busy||disabled} onChange={e=>setReason(e.target.value)} placeholder="Reason for approval"/></label>
  <div className="reason-presets" aria-label="Quick approval reason presets">
   {["Verified statement line","Confirmed business spend","Confirmed personal expense"].map(p=><button type="button" key={p} className="preset-chip" disabled={busy||disabled} onClick={()=>setReason(p)}>{p}</button>)}
  </div>
  <button className="primary" disabled={busy||disabled||!type||reason.trim().length<3}>{busy?"Approving row…":"Approve row"}</button>{error&&<p role="alert" className="error">{error}</p>}
 </form>;
}

export function NormalizationScreen({source,onChange}:{source:Preview;onChange:(notice?:string)=>Promise<void>}){
 const path="/documents/"+source.document.id;
 const [accounts,setAccounts]=useState<VersionedAccount[]>([]),[config,setConfig]=useState<MappingConfig>(()=>initial(source)),[saved,setSaved]=useState<Saved|null>(null),[result,setResult]=useState<Result|null>(null),[offset,setOffset]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(""),[progress,setProgress]=useState(""),[editing,setEditing]=useState(false);
 const [accountModalOpen,setAccountModalOpen]=useState(false),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState(""),[bulkBusy,setBulkBusy]=useState(false),[showReversals,setShowReversals]=useState(false);

 async function loadRows(at=0){const r=await api<Result>(path+"/normalized?offset="+at);setResult(r);setOffset(at)}
 async function load(){
  const [a,m]=await Promise.all([loadAccounts(),api<{mapping:Saved|null}>(path+"/mapping")]);setAccounts(a);setSaved(m.mapping);
  if(m.mapping){setConfig(m.mapping.config);await loadRows()}
 }

 async function initialize(){setLoading(true);setLoadError("");try{await load()}catch(e){setLoadError((e as Error).message)}finally{setLoading(false)}}
 useEffect(()=>{void initialize()},[source.document.id]);


 function change<K extends keyof MappingConfig>(k:K,v:MappingConfig[K]){setError("");setConfig(old=>({...old,[k]:v}))}
 const suggested=findHeader(source.rows);
 const suggestedHeader=suggested?source.rows.find(r=>r===suggested.row):undefined;
 function selectHeader(id:string){const r=source.rows.find(row=>row.id===id),m=r?suggestMapping(r.cells):null;setError("");setConfig(old=>({...old,headerId:r?.id??"",date:m?.date??-1,description:m?.description??-1,mode:m?.debit!==undefined?"split":m?.direction!==undefined?"direction":"signed",debit:m?.debit,credit:m?.credit,amount:m?.amount,direction:m?.direction,reference:m?.reference,balance:m?.balance}))}
 const head=source.rows.find(r=>r.id===config.headerId);
 const columns=head?.cells??[];
 const columnSuggestion=head?suggestMapping(head.cells):null;
 const selectedAccount=accounts.find(a=>a.id===config.accountId);
 const manualCurrency=/^manual-entry-[0-9a-f-]{36}\.csv$/.test(source.document.filename)&&source.rows.length===2&&source.rows[1]?.cells[4]==="User-entered (not a bank statement)"?source.rows[1].cells[5]:undefined;

 const problems=mappingProblems(config,head,selectedAccount,manualCurrency);
 const suggestions=head&&selectedAccount?suggestStatementSettings(source.rows,head,config,selectedAccount):null;
 const approvalBlocked=!!result&&(!["passed","unavailable"].includes(result.balance?.status??"")||result.state!=="ready");
 const columnName=(index:number|undefined)=>index===undefined?"Not supplied":columns[index]??"Column "+(index+1);
 function applySettings(){if(!suggestions)return;setConfig(old=>({...old,...(suggestions.opening!==undefined&&suggestions.closing!==undefined?{opening:suggestions.opening,closing:suggestions.closing}:{}),...(suggestions.order?{order:suggestions.order}:{})}));setError("")}
 const samplePreview=useMemo(()=>{
  if(!head||!selectedAccount||mappingProblems(config,head,selectedAccount,manualCurrency).length)return [];
  const headerIdx=source.rows.findIndex(r=>r.id===head.id);
  const candidates=source.rows.slice(Math.max(0,headerIdx+1),headerIdx+6);
  return candidates.slice(0,3).map(row=>({
   id:row.id,
   parsed:normalizeRow(row,head,config,selectedAccount.currency)
  }));
 },[head,selectedAccount,config,source.rows,manualCurrency]);

 async function normalize(version:number){
  let n=0;while(n<1001){
   const r=await api<{done:boolean;processed?:number}>(path+"/normalize",{version});
   if(r.done){setProgress("Normalization complete. Review each row before approval.");await load();await onChange();return}
   n++;setProgress("Normalizing source records — batch "+n);
  }throw Error("Normalization batch limit reached; resume from the saved mapping.");
 }

 async function run(newMapping:boolean){
  if(busy||bulkBusy||loading)return;
  if(newMapping&&problems.length){setError(problems[0]!);return}
  setBusy(true);setError("");try{
   let version=saved?.version;
   if(newMapping){
    if(manualCurrency&&selectedAccount?.currency!==manualCurrency)throw Error("Select an account in "+manualCurrency+" for this manual entry.");
    const r=await api<{version:number}>(path+"/mapping",{revision:source.document.revision,config});version=r.version;setEditing(false);
   }
   if(!version)throw Error("Confirm mapping first");await normalize(version);
  }catch(e){setError((e as Error).message);await load().catch(()=>{})}finally{setBusy(false)}
 }

 const mappingLocked=["partially_committed","committed"].includes(source.document.status);
 const selectColumn=(key:"date"|"description"|"debit"|"credit"|"amount"|"direction"|"reference"|"balance",label:string,optional=false)=><label data-suggestion={suggestionState(config[key],columnSuggestion?.[key])}>{label}<SuggestedField state={suggestionState(config[key],columnSuggestion?.[key])}/><select value={config[key]===-1?"":config[key]??""} required={!optional} onChange={e=>change(key,e.target.value===""?undefined:Number(e.target.value))}><option value="">{optional?"Not supplied":"Select column"}</option>{columns.map((v,i)=><option value={i} key={i}>{i+1}. {v||"(empty)"}{columnSuggestion?.[key]===i?" (Suggested)":""}</option>)}</select></label>;

 return <section className="normalization-section" aria-label="Financial normalization" data-guide-target="mapping" aria-busy={busy||loading}>
  <h2>Confirm financial mapping</h2>
  <p className="muted">Select the actual account, date format and transaction direction. A positive credit is not automatically income.</p>{manualCurrency&&<p className="mapping-note">User-entered source · {manualCurrency}. This is not bank-issued evidence. Select an account with the same currency.</p>}
  {!saved&&!findHeader(source.rows)&&<p role="note" className="mapping-note">No supported statement layout detected. Choose a genuine header and columns manually only if this is a financial statement. Otherwise discard the document; no transactions will be created automatically.</p>}
  {error&&<p role="alert" className="error">{error}</p>}
  {busy?<LoadingState label={progress||"Checking mapping…"} detail="Validating source rows and statement balances."/>:progress&&<p role="status">{progress}</p>}

  {accountModalOpen&&<CreateAccountDialog onClose={()=>setAccountModalOpen(false)} onCreated={a=>{setAccounts(old=>[...old.filter(v=>v.id!==a.id),a]);change("accountId",a.id);setAccountModalOpen(false)}}/>}

  {loading&&<LoadingState label="Loading financial mapping…" detail="Retrieving your accounts and saved mapping." blocks={2}/>}
  {loadError&&<div role="alert" className="panel"><p>{loadError}</p><button className="secondary" disabled={loading} onClick={()=>void initialize()}>Retry mapping</button></div>}
  {!loading&&!loadError&&(!saved||editing)&&<div className="panel">
   <form className="mapping-form" onSubmit={e=>{e.preventDefault();void run(true)}}>
    <div className="report-heading"><h3>Statement columns</h3><button type="button" className="secondary" onClick={()=>setAccountModalOpen(true)}>+ New account</button></div>
    {suggestedHeader&&<p className="muted">Blue fields match suggested values. A suggestion is not a confirmed financial decision; verify it against the original.</p>}
    {suggestedHeader&&<div className="mapping-suggestion"><div><strong>Suggested header · {formatLocator(suggestedHeader.locator)}</strong><p>{suggestedHeader.cells.join(" · ")}</p></div><button type="button" className="secondary" disabled={busy} onClick={()=>selectHeader(suggestedHeader.id)}>Use suggested mapping</button></div>}
    {head&&suggestedHeader&&head.id!==suggestedHeader.id&&<p role="status" className="mapping-note">The selected row differs from the detected transaction header. Use the suggested mapping or verify your manual selection against the original.</p>}
    <div className="mapping-grid">
     <label>Statement account<select aria-label="Statement account" value={config.accountId} required onChange={e=>change("accountId",e.target.value)}><option value="">Select account</option>{accounts.filter(a=>(!a.archived||a.id===saved?.config.accountId)&&(!manualCurrency||a.currency===manualCurrency)).map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency} · {a.type}{a.archived?" (archived; existing mapping only)":""}</option>)}</select></label>
     <label data-suggestion={suggestionState(config.headerId,suggestedHeader?.id)}>Header row<SuggestedField state={suggestionState(config.headerId,suggestedHeader?.id)}/><select required value={config.headerId} aria-invalid={!!head&&head.cells.filter(c=>c.trim()).length<3} onChange={e=>selectHeader(e.target.value)}><option value="">Select actual statement header</option>{source.rows.map((r,i)=><option key={r.id} value={r.id}>{i+1}: {r.cells.join(" | ").slice(0,180)}{r.id===suggestedHeader?.id?" (Suggested)":""}</option>)}</select></label>
     {selectColumn("date","Date column")}{selectColumn("description","Description column")}
     <label data-suggestion={suggestionState(config.mode,columnSuggestion?(columnSuggestion.debit!==undefined?"split":columnSuggestion.direction!==undefined?"direction":"signed"):undefined)}>Amount layout<SuggestedField state={suggestionState(config.mode,columnSuggestion?(columnSuggestion.debit!==undefined?"split":columnSuggestion.direction!==undefined?"direction":"signed"):undefined)}/><select value={config.mode} onChange={e=>change("mode",e.target.value as MappingConfig["mode"])}><option value="split">Separate debit and credit</option><option value="signed">Signed amount</option><option value="direction">Amount and DR/CR</option></select></label>
     {config.mode==="split"?<>{selectColumn("debit","Debit column")}{selectColumn("credit","Credit column")}</>:<>{selectColumn("amount","Amount column")}{config.mode==="direction"?selectColumn("direction","DR/CR column"):<label>Signed amount convention<select value={config.signedConvention} onChange={e=>change("signedConvention",e.target.value as MappingConfig["signedConvention"])}><option value="outflow-negative">Negative = outflow</option><option value="outflow-positive">Positive = outflow</option></select></label>}</>}
     {selectColumn("reference","Reference column",true)}{selectColumn("balance","Running balance column",true)}
     <label>Date format<select value={config.dateOrder} onChange={e=>change("dateOrder",e.target.value as MappingConfig["dateOrder"])}>{["ISO","DMY","MDY","EXCEL1900","EXCEL1904"].map(v=><option key={v}>{v}</option>)}</select></label>
     <label>Thousands grouping<select value={config.grouping} onChange={e=>change("grouping",e.target.value as MappingConfig["grouping"])}><option value="indian">Indian</option><option value="western">Western</option><option value="none">None</option></select></label>
     <label data-suggestion={suggestionState(config.order,suggestions?.order)}>Source order<SuggestedField state={suggestionState(config.order,suggestions?.order)}/><select value={config.order} onChange={e=>change("order",e.target.value as MappingConfig["order"])}><option value="oldest-first">Oldest first</option><option value="newest-first">Newest first</option></select></label>
     <label data-suggestion={suggestionState(config.opening,suggestions?.opening)}>Opening balance (optional)<SuggestedField state={suggestionState(config.opening,suggestions?.opening)}/><input value={config.opening??""} onChange={e=>change("opening",e.target.value||undefined)}/></label>
     <label data-suggestion={suggestionState(config.closing,suggestions?.closing)}>Closing balance (optional)<SuggestedField state={suggestionState(config.closing,suggestions?.closing)}/><input value={config.closing??""} onChange={e=>change("closing",e.target.value||undefined)}/></label>
    </div>

    {suggestions?.accountHint&&<SuggestionNote review title="Check account type">{suggestions.accountHint}</SuggestionNote>}
    {suggestions&&(suggestions.opening!==undefined||suggestions.order)&&<div className="mapping-suggestion"><div><strong>Suggested statement settings</strong>{suggestions.opening!==undefined&&<p>Source-reported balances: opening {suggestions.opening} · closing {suggestions.closing}</p>}{suggestions.order&&<p>Detected order: {suggestions.order.replaceAll("-"," ")} ({suggestions.sampleCount} sample transactions)</p>}<p>Compare these suggestions with the original before applying.</p></div><button type="button" className="secondary" disabled={busy} onClick={applySettings}>Use suggested balances and order</button></div>}
    {samplePreview.length>0&&<div className="live-parse-preview" aria-label="Live mapping preview">
     <strong>Live sample parse ({selectedAccount?.currency})</strong>
     <div className="table-scroll"><table><thead><tr><th>Parsed date</th><th>Description</th><th>Signed amount</th><th>Status</th></tr></thead><tbody>
      {samplePreview.map(item=><tr key={item.id}><td>{item.parsed.date??"—"}</td><td>{item.parsed.description??item.parsed.reason??"—"}</td><td className="money">{item.parsed.amount?selectedAccount?.currency+" "+item.parsed.amount:"—"}</td><td><span className="status-badge" data-kind={item.parsed.disposition==="candidate"?"pending":item.parsed.disposition==="metadata"?"neutral":"blocked"}>{item.parsed.disposition}</span></td></tr>)}
     </tbody></table></div>
    </div>}

    <p className="muted">For credit cards, use the outstanding liability balance. Rows before the header and other worksheets are excluded as metadata. Verify the selected scope.</p>
    {problems.length>0&&<div className="mapping-validation" aria-live="polite" id="mapping-problems"><strong>Before confirming</strong><ul>{problems.map(problem=><li key={problem}>{problem}</li>)}</ul></div>}
    {!problems.length&&samplePreview.length>0&&samplePreview.every(row=>row.parsed.disposition!=="candidate")&&<p role="status" className="mapping-note">No valid transaction in the sample. Check the header and date/amount settings before continuing. Uncertain records remain unapproved.</p>}
    <button className="primary" disabled={busy||problems.length>0} aria-describedby={problems.length?"mapping-problems":undefined}>Confirm and normalize</button>
   </form>
  </div>}

  {saved&&!editing&&<div className="panel"><div className="report-heading"><p>Mapping version {saved.version} · <span className="status-badge" data-kind={saved.state==="ready"?"verified":"pending"}>{saved.state}</span></p><div className="document-actions">{saved.state==="normalizing"&&<button className="secondary" disabled={busy} onClick={()=>void run(false)}>Resume normalization</button>}{!mappingLocked&&saved.version<5&&<button className="secondary" disabled={busy||bulkBusy} onClick={()=>{setEditing(true);setProgress("")}}>Revise mapping</button>}</div></div></div>}

  {saved&&!editing&&<div className="panel mapping-form" aria-label="Saved mapping settings"><h3>Saved mapping settings</h3><dl className="mapping-grid"><div><dt>Account and type</dt><dd>{selectedAccount?.name??"Unavailable"} · {selectedAccount?.type??"Unknown"} · {selectedAccount?.currency}</dd></div><div><dt>Source order</dt><dd>{config.order}</dd></div><div><dt>Date / description</dt><dd>{columnName(config.date)} / {columnName(config.description)} · {config.dateOrder}</dd></div><div><dt>Amount layout</dt><dd>{config.mode==="split"?columnName(config.debit)+" / "+columnName(config.credit):columnName(config.amount)+(config.mode==="direction"?" / "+columnName(config.direction):" · "+config.signedConvention)}</dd></div><div><dt>Running balance / reference</dt><dd>{columnName(config.balance)} / {columnName(config.reference)}</dd></div><div><dt>Opening / closing balance</dt><dd>{config.opening??"Not supplied"} / {config.closing??"Not supplied"}</dd></div><div><dt>Number grouping</dt><dd>{config.grouping}</dd></div></dl></div>}
  {result&&!editing&&!loading&&!loadError&&<section className="normalized-review" aria-label="Normalized transactions">
   {result.balance&&<div className="panel balance-panel">
    <div className="report-heading"><h3>Statement balance: {result.balance.status}</h3><span className="status-badge" data-kind={result.balance.status==="passed"?"verified":result.balance.status==="unavailable"?"neutral":"blocked"}>{result.balance.status}</span></div>
    <p>{result.balance.reason}</p>
    <p>Source rows: {result.balance.total} · Candidates: {result.balance.candidates} · Invalid: {result.balance.invalid}</p>
    <p>Net account movement: {result.balance.currency} {result.balance.net}</p>
    {result.balance.opening!==null&&<p>Opening {result.balance.opening} · Expected closing {result.balance.calculatedClosing} · Reported closing {result.balance.closing}</p>}
    {approvalBlocked&&<div role="alert" className="mapping-validation"><strong>Approval paused — fix the mapping first</strong><p>Check whether this is a bank asset or credit card liability, the transaction order, running balance column and reported opening/closing balances. Do not remove balance checks to force approval.</p>{suggestions?.accountHint&&<p>{suggestions.accountHint}</p>}{suggestions?.order&&suggestions.order!==config.order&&<p>The sample dates indicate {suggestions.order.replaceAll("-"," ")}, but the saved mapping uses {config.order.replaceAll("-"," ")}.</p>}<p>Running balance mismatches: {result.balance.runningMismatch}. {result.balance.invalid>0?"Some extracted rows also need correction.":""}</p>{!mappingLocked&&saved&&saved.version<5&&<button className="secondary" disabled={busy||bulkBusy} onClick={()=>{setEditing(true);setProgress("")}}>Review and correct mapping</button>}</div>}
    {!!result.balance.diagnostics?.length&&<div className="table-scroll"><table><caption>Balance discrepancies ({result.balance.diagnostics.length} of {result.balance.diagnosticCount??result.balance.diagnostics.length})</caption><thead><tr><th>Source row</th><th>Check</th><th>Expected</th><th>Reported</th></tr></thead><tbody>{result.balance.diagnostics.map((d,i)=><tr key={i}><td>{formatLocator(d.locator)}</td><td>{d.reason}</td><td>{d.expected??"Unknown"}</td><td>{d.actual??"Missing"}</td></tr>)}</tbody></table></div>}
    <p className="muted">A passing balance check is not proof of perfect extraction.</p>
   </div>}
   {!approvalBlocked&&<><BulkStatementReview key={result.version+":"+offset} rows={result.rows} currency={result.currency} disabled={busy} onBusy={setBulkBusy} approve={async(rawId,type,reason)=>{await api(path+"/approve",{version:result.version,rawId,type,reason})}} refresh={async notice=>{await loadRows(offset);await onChange(notice)}}/><label className="checkbox-label"><input type="checkbox" disabled={bulkBusy||busy} checked={showReversals} onChange={e=>setShowReversals(e.target.checked)}/> Show advanced reversal controls for all rows</label></>}
   <div className="table-scroll" tabIndex={0} role="region" aria-label="Normalized transaction table"><table><thead><tr><th>Source evidence</th><th>Date / description</th><th>Amount</th><th>Review</th></tr></thead><tbody>{result.rows.map(r=><tr key={r.rawId}><td>{r.source.cells.join(" | ")}</td><td>{r.date??"—"}<br/>{r.description??r.reason??"—"}</td><td className="money">{r.amount===null?"—":result.currency+" "+r.amount}</td><td>{approvalBlocked&&r.disposition==="candidate"&&!r.transactionId?<span className="status-badge" data-kind="blocked">Approval paused — balance or mapping needs review</span>:<RowApproval key={result.version+":"+r.rawId} row={r} disabled={busy||bulkBusy||approvalBlocked} onApprove={async(type,reason)=>{await api(path+"/approve",{version:result.version,rawId:r.rawId,type,reason});await loadRows(offset);await onChange()}}/>}{!busy&&!bulkBusy&&!approvalBlocked&&r.disposition==="candidate"&&!r.transactionId&&result.state==="ready"&&<><OverlapReview documentId={source.document.id} rawId={r.rawId} onChange={async()=>{await loadRows(offset);await onChange()}}/>{(showReversals||reversalHint(r.description)||r.approvedType==="pending reversal")&&<ReversalReview documentId={source.document.id} rawId={r.rawId} onChange={async()=>{await loadRows(offset);await onChange()}}/>}</>}</td></tr>)}</tbody></table></div>
   <div className="document-actions">{offset>0&&<button className="secondary" disabled={busy||bulkBusy} onClick={()=>void loadRows(Math.max(0,offset-25)).catch(e=>setError(e.message))}>Previous</button>}{result.next!==null&&<button className="secondary" disabled={busy||bulkBusy} onClick={()=>void loadRows(result.next!).catch(e=>setError(e.message))}>Next normalized page</button>}</div>
  </section>}
 </section>;
}

export function LedgerList({refreshKey}:{refreshKey:number}){
 const [rows,setRows]=useState<{id:string;transaction_date:string;description:string;amount:string;currency:string;type:string;account_name:string}[]>([]),[error,setError]=useState(""),[offset,setOffset]=useState(0),[next,setNext]=useState<number|null>(null);
 useEffect(()=>{void api<{transactions:typeof rows;next:number|null}>("/transactions?offset="+offset).then(r=>{setRows(r.transactions);setNext(r.next);setError("")}).catch(e=>setError(e.message))},[refreshKey,offset]);
 return <section className="preview-section" aria-label="Approved ledger"><h2>Approved ledger</h2><p className="muted">Only explicitly approved canonical transactions appear here. Duplicate source links do not create extra ledger entries.</p>{error&&<p role="alert">{error}</p>}{rows.length?<div className="table-scroll" tabIndex={0} role="region" aria-label="Approved ledger table"><table><thead><tr><th>Date</th><th>Description</th><th>Account</th><th>Type</th><th>Amount</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.transaction_date}</td><td>{r.description}</td><td>{r.account_name}</td><td>{r.type.replaceAll("_"," ")}</td><td className="money">{r.currency} {r.amount}</td></tr>)}</tbody></table></div>:<p className="muted">No approved transactions.</p>}{offset>0&&<button className="secondary" onClick={()=>setOffset(Math.max(0,offset-50))}>Previous ledger page</button>}{next!==null&&<button className="secondary" onClick={()=>setOffset(next)}>Next ledger page</button>}</section>;
}
