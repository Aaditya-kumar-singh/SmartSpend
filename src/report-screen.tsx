import {apiFetch} from "./auth-client";
import {LoadingState} from "./workspace-guide";
import {loadAccounts} from "./account-list";
import {SpendInsights} from "./spend-insights";
import {FxPreview} from "./fx-preview";
import {ConsolidatedReport} from "./consolidated-report";
import {PlanningPanel} from "./planning-panel";
import {monthRange} from "../shared/planning";
import {monthlySpendCsv} from "../shared/spend-insights";
import {useEffect,useLayoutEffect,useState,useRef} from "react";
import type {ExportRow} from "../shared/export";
import {transactionTypeSchema} from "../shared/contracts";
import {EvidenceDrawer,type InspectorTarget} from "./evidence-drawer";
import {defaultReportFilter,resetWorkspaceFilter,setWorkspaceFilter,useWorkspaceFilter,type ReportFilter} from "./workspace-state";

type Metrics={count:number;gross:string;refunds:string;reversals:string;netExpense:string;income:string;merchantIncome:string;merchantFees:string;cashOutflow:string;surplus:string};
type Group=Metrics&{key?:string;label:string};
type Summary={version:number;currency:string;summary:Metrics&{neutral_legs:number;first_date:string|null;last_date:string|null};breakdown:Group[];months:Group[];breakdownTruncated:boolean;monthsTruncated:boolean;review:{pending:number;pendingValue:string;invalid:number;unprocessedDocuments:number;scope:string}};
type Tx=ExportRow&Metrics&{account_id?:string};
type Page={version:number;rows:Tx[];next:number|null};
type Options={accounts:{id:string;name:string;masked_identifier:string|null;currency:string;type:string}[];categories:{id:string;name:string;archived:number}[];payments:string[];currencies:string[]};

const fmt=(currency:string,v:string)=>{const [whole,fraction]=v.split(".");return currency+" "+whole!.replace(/\B(?=(\d{3})+(?!\d))/g,",")+(fraction===undefined?"":"."+fraction)};
async function api<T>(path:string,signal?:AbortSignal):Promise<T>{const r=await apiFetch("/api/v1/analytics"+path,{signal,cache:"no-store"});if(!r.ok){const e=await r.json().catch(()=>({})) as {code?:string};throw Error(e.code==="STALE_SNAPSHOT"?"Ledger changed. Refresh the report before continuing.":e.code??"Report unavailable")}return r.json()}
function params(f:ReportFilter,extra:Record<string,string>={}){return new URLSearchParams(Object.entries({...f,...extra}).filter(([,v])=>v!=="")).toString()}

function validatePage(p:Page,version:number,currency:string,at:number,count:number){
 if(p.version!==version)throw Error("Ledger changed. Refresh the report before continuing.");
 if(!Number.isSafeInteger(at)||at<0||at>count||!Number.isSafeInteger(count)||count<0||count>10000||!Array.isArray(p.rows)||p.rows.length>50||at+p.rows.length>count)throw Error("Invalid report page");
 if(new Set(p.rows.map(r=>r.id)).size!==p.rows.length||p.rows.some(r=>!r.id||r.currency!==currency))throw Error("Invalid report rows");
 if(p.next===null){if(at+p.rows.length!==count)throw Error("Snapshot row count mismatch")}
 else if(!Number.isSafeInteger(p.next)||p.next<=at||p.next!==at+p.rows.length||p.next>=count||p.rows.length!==50)throw Error("Invalid report page cursor");
}

function Breakdown({
 rows,
 currency,
 dimension="month",
 monthly=false,
 onMonth,
 onDrilldown
}:{
 rows:Group[];
 currency:string;
 dimension?:string;
 monthly?:boolean;
 onMonth?:(month:string)=>void;
 onDrilldown?:(group:Group)=>void;
}){
 const [selected,setSelected]=useState<number|null>(null);
 const visible=rows.slice(0,monthly?12:8),detail=selected===null?null:visible[selected];
 const max=Math.max(1,...rows.flatMap(r=>monthly?[Math.abs(Number(r.income)),Math.abs(Number(r.netExpense))]:[Math.abs(Number(r.netExpense))]));
 if(!rows.length)return <div className="rich-empty"><p className="empty">No approved transactions in this scope. Adjust filters or approve staged rows in <a href="#documents">Documents</a>.</p></div>;
 return <>
  <p className="muted chart-hint">Select a {monthly?"month":"group"} to inspect its exact values.</p>
  <div className={"report-bars"+(monthly?" monthly-bars":"")}>
   {visible.map((r,i)=><button type="button" className="bar-row chart-select" aria-pressed={selected===i} aria-label={"Inspect "+r.label} key={r.key??r.label+i} onClick={()=>setSelected(v=>v===i?null:i)}>
    {monthly&&<span className="month-label">{r.label}</span>}
    <div className="bar-series">
     <div className="bar-label"><span>{monthly?"Expenses":r.label}</span><strong>{fmt(currency,r.netExpense)}</strong></div>
     <div className="bar-track"><span className={Number(r.netExpense)<0?"negative":"expense"} style={{width:Math.abs(Number(r.netExpense))/max*100+"%"}}/></div>
     {monthly&&<><div className="bar-label"><span>Income</span><strong>{fmt(currency,r.income)}</strong></div><div className="bar-track"><span className={Number(r.income)<0?"negative":"income"} style={{width:Math.abs(Number(r.income))/max*100+"%"}}/></div></>}
    </div>
   </button>)}
  </div>
  {detail&&<div className="chart-selection" role="region" aria-label="Selected chart details">
   <div className="report-heading"><strong>{detail.label}</strong><button type="button" className="text-action" onClick={()=>setSelected(null)}>Clear selection</button></div>
   <dl className="metric-detail"><dt>Net expenses</dt><dd>{fmt(currency,detail.netExpense)}</dd><dt>Net income</dt><dd>{fmt(currency,detail.income)}</dd><dt>Transactions</dt><dd>{detail.count}</dd></dl>
   <div className="document-actions">
    {monthly&&onMonth&&/^\d{4}-\d{2}$/.test(detail.label)&&<button type="button" className="secondary" onClick={()=>onMonth(detail.label)}>Filter to this month</button>}
    {!monthly&&onDrilldown&&detail.key&&["category","account","payment","month"].includes(dimension)&&<button type="button" className="secondary" onClick={()=>onDrilldown(detail)}>Filter to this {dimension}</button>}
   </div>
  </div>}
  <details className="chart-data"><summary>View exact data ({rows.length} groups)</summary><div className="table-scroll" role="region" aria-label="Chart exact values" tabIndex={0}><table><thead><tr><th>Group</th><th>Net expenses</th><th>Net income</th><th>Transactions</th></tr></thead><tbody>{rows.map((r,i)=><tr key={r.key??r.label+i}><td>{r.label}</td><td>{fmt(currency,r.netExpense)}</td><td>{fmt(currency,r.income)}</td><td>{r.count}</td></tr>)}</tbody></table></div></details>
 </>;
}

export function ReportScreen({view,refreshKey,sessionMode}:{view:"overview"|"analytics"|"transactions";refreshKey:number;sessionMode:"local"|"supabase"|"access"|"demo"|null}){
 const filter=useWorkspaceFilter();
 const [options,setOptions]=useState<Options|null>(null),[draft,setDraft]=useState<ReportFilter>(filter),[summary,setSummary]=useState<Summary|null>(null),[page,setPage]=useState<Page|null>(null),[offset,setOffset]=useState(0),[error,setError]=useState(""),[loading,setLoading]=useState(true),[exporting,setExporting]=useState(""),[refresh,setRefresh]=useState(0);
 const [inspector,setInspector]=useState<InspectorTarget|null>(null);
 const abort=useRef<AbortController|null>(null),pageRequest=useRef<AbortController|null>(null);
 const [advanced,setAdvanced]=useState(true),[paging,setPaging]=useState(false);

 useEffect(()=>{setDraft(filter)},[filter]);

 const commitFilter=(next:ReportFilter)=>{setDraft(next);setWorkspaceFilter(next);setOffset(0)};

 const monthScope=(month:string)=>{
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return;
  const [y,m]=month.split("-").map(Number),last=new Date(Date.UTC(y!,m!,0)).getUTCDate();
  const first=month+"-01",end=month+"-"+String(last).padStart(2,"0");
  const from=filter.from&&filter.from>first?filter.from:first,to=filter.to&&filter.to<end?filter.to:end;
  if(from<=to)commitFilter({...filter,from,to});
 };

 const dimensionDrilldown=(group:Group)=>{
  if(!group.key)return;
  if(filter.dimension==="month"){monthScope(group.key);return}
  if(filter.dimension==="category")commitFilter({...filter,category:group.key});
  else if(filter.dimension==="account")commitFilter({...filter,account:group.key});
  else if(filter.dimension==="payment")commitFilter({...filter,payment:group.key});
 };

 const activeFilters=(["from","to","account","category","type","payment","q"] as const).filter(k=>filter[k]);
 const filterLabel=(k:typeof activeFilters[number])=>k==="account"?options?.accounts.find(a=>a.id===filter.account)?.name??filter.account:k==="category"?options?.categories.find(c=>c.id===filter.category)?.name??filter.category:filter[k];
 const dirty=params(draft)!==params(filter);

 useLayoutEffect(()=>()=>{pageRequest.current?.abort();abort.current?.abort()},[filter,refresh,refreshKey,view]);
 useEffect(()=>{const a=new AbortController();setLoading(true);setPaging(false);setError("");setSummary(null);setPage(null);setOffset(0);
  void (async()=>{try{const [o,s]=await Promise.all([api<Options>("/options",a.signal),api<Summary>("/summary?"+params(filter),a.signal)]);const p=await api<Page>("/transactions?"+params(filter,{version:String(s.version)}),a.signal);if(!a.signal.aborted){validatePage(p,s.version,filter.currency,0,s.summary.count);const accounts=o.accounts.length===200?await loadAccounts(a.signal):o.accounts;if(a.signal.aborted)return;setOptions({...o,accounts});setSummary(s);setPage(p)}}catch(e){if(!a.signal.aborted)setError((e as Error).message)}finally{if(!a.signal.aborted)setLoading(false)}})();return()=>a.abort();
 },[filter,refresh,refreshKey,view]);

 const change=(k:keyof ReportFilter,v:string)=>setDraft(old=>({...old,[k]:v,...(k==="currency"?{account:""}:{})}));
 const apply=()=>{setWorkspaceFilter({...draft});setOffset(0)};

 async function go(at:number){
  if(!summary)return;pageRequest.current?.abort();const controller=new AbortController();pageRequest.current=controller;setError("");setPaging(true);
  try{const p=await api<Page>("/transactions?"+params(filter,{offset:String(at),version:String(summary.version)}),controller.signal);
   if(controller.signal.aborted||pageRequest.current!==controller)return;
   validatePage(p,summary.version,filter.currency,at,summary.summary.count);setPage(p);setOffset(at)
  }catch(e){if(!controller.signal.aborted&&pageRequest.current===controller)setError((e as Error).message)}
  finally{if(pageRequest.current===controller){pageRequest.current=null;setPaging(false)}}
 }

 async function loadInsights(signal:AbortSignal):Promise<Tx[]>{
  if(!summary)throw Error("Report unavailable");
  const rows:Tx[]=[],seen=new Set<string>();let at=0;
  while(true){
   const p=await api<Page>("/transactions?"+params(filter,{offset:String(at),version:String(summary.version)}),signal);
   if(signal.aborted)throw Error("Analysis cancelled");
   validatePage(p,summary.version,filter.currency,at,summary.summary.count);
   for(const row of p.rows){if(seen.has(row.id))throw Error("Duplicate report transaction");seen.add(row.id);rows.push(row)}
   if(p.next===null)return rows;at=p.next;
  }
 }

 async function loadCurrency(currency:string,signal:AbortSignal):Promise<Tx[]>{
  if(!summary)throw Error("Report unavailable");
  if(currency===filter.currency)return loadInsights(signal);
  const scope={...filter,currency,account:""};
  const s=await api<Summary>("/summary?"+params(scope),signal);
  if(s.version!==summary.version)throw Error("Ledger changed. Refresh the report before continuing.");
  const rows:Tx[]=[],seen=new Set<string>();let at=0;
  while(true){const p=await api<Page>("/transactions?"+params(scope,{offset:String(at),version:String(s.version)}),signal);validatePage(p,s.version,currency,at,s.summary.count);for(const row of p.rows){if(seen.has(row.id))throw Error("Duplicate report transaction");seen.add(row.id);rows.push(row)}if(p.next===null)return rows;at=p.next}
 }

 function downloadMonthly(){
  if(!summary)return;
  const csv=monthlySpendCsv(summary.months,summary.currency,summary.version,params(filter),summary.monthsTruncated);
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="smartspend-monthly-"+summary.currency+"-v"+summary.version+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }

 async function download(format:"csv"|"xlsx"){
  if(!summary||exporting||abort.current)return;const controller=new AbortController();abort.current=controller;setExporting("Collecting report…");setError("");
  try{let at=0;const rows:ExportRow[]=[],seen=new Set<string>();while(true){const p=await api<Page>("/transactions?"+params(filter,{offset:String(at),version:String(summary.version)}),controller.signal);if(controller.signal.aborted)return;validatePage(p,summary.version,filter.currency,at,summary.summary.count);for(const row of p.rows){if(seen.has(row.id))throw Error("Duplicate report transaction");seen.add(row.id);rows.push(row)}if(rows.length>10000)throw Error("Export exceeds limit");setExporting("Preparing "+rows.length+" transactions…");if(p.next===null)break;at=p.next}
   if(rows.length!==summary.summary.count)throw Error("Snapshot row count mismatch");
   const bytes=await new Promise<ArrayBuffer>((resolve,reject)=>{
    if(controller.signal.aborted){reject(Error("Export cancelled"));return}
    const w=new Worker(new URL("./export.worker.ts",import.meta.url),{type:"module"});
    const cleanup=()=>{controller.signal.removeEventListener("abort",stop);w.terminate()};
    const stop=()=>{cleanup();reject(Error("Export cancelled"))};
    controller.signal.addEventListener("abort",stop,{once:true});
    w.onmessage=e=>{cleanup();e.data.error?reject(Error(e.data.error)):resolve(e.data.bytes)};
    w.onerror=()=>{cleanup();reject(Error("Export worker failed"))};
    try{w.postMessage({rows,version:summary.version,format,scope:params(filter)})}catch(e){cleanup();reject(e)}
   });
   if(controller.signal.aborted)return;
   const url=URL.createObjectURL(new Blob([bytes],{type:format==="csv"?"text/csv;charset=utf-8":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));const a=document.createElement("a");a.href=url;a.download="smartspend-"+filter.currency+"-v"+summary.version+"."+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
  }catch(e){if(!controller.signal.aborted)setError((e as Error).message)}finally{if(abort.current===controller){abort.current=null;setExporting("")}}
 }

 function openInspector(r:Tx,initialTab:"evidence"|"edit"|"audit"="evidence"){
  setInspector({
   id:r.id,
   description:r.effective_description??r.description,
   transaction_date:r.transaction_date,
   amount:r.amount,
   currency:r.currency,
   account_name:r.account_name,
   type:r.type,
   payment_method:r.payment_method,
   categories:r.categories,
   merchants:r.merchants,
   source_count:r.source_count,
   sources:r.sources,
   initialTab
  });
 }

 const s=summary?.summary;
 return <section aria-label={view==="transactions"?"Transaction tracker":"Financial report"} className="report-screen">
 <>
 <form className="filter-bar interactive-filter" data-guide-target="filters" onSubmit={e=>{e.preventDefault();apply()}}>
  <div className="filter-heading"><strong>Report filters</strong><button type="button" className="text-action" aria-expanded={advanced} aria-controls="advanced-report-filters" onClick={()=>setAdvanced(v=>!v)}>{advanced?"Hide advanced filters":"Show advanced filters"} <span aria-hidden="true">{advanced?"−":"+"}</span></button></div>
  <label>Currency<select aria-label="Currency" value={draft.currency} onChange={e=>change("currency",e.target.value)}>{[...new Set([draft.currency,filter.currency,...(options?.currencies??[])])].map(c=><option key={c}>{c}</option>)}</select></label>
  <div id="advanced-report-filters" className="advanced-report-filters" hidden={!advanced}>
   <label>From<input type="date" value={draft.from} onChange={e=>change("from",e.target.value)}/></label>
   <label>To<input type="date" value={draft.to} onChange={e=>change("to",e.target.value)}/></label>
   <label>Account<select value={draft.account} onChange={e=>change("account",e.target.value)}><option value="">All accounts</option>{options?.accounts.filter(a=>a.currency===draft.currency).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
   <label>Category<select value={draft.category} onChange={e=>change("category",e.target.value)}><option value="">All categories</option>{options?.categories.map(c=><option key={c.id} value={c.id}>{c.name}{c.archived?" (archived)":""}</option>)}</select></label>
   <label>Type<select value={draft.type} onChange={e=>change("type",e.target.value)}><option value="">All types</option>{transactionTypeSchema.options.map(t=><option key={t} value={t}>{t.replaceAll("_"," ")}</option>)}</select></label>
   <label>Payment<select value={draft.payment} onChange={e=>change("payment",e.target.value)}><option value="">All methods</option>{options?.payments.map(p=><option key={p}>{p}</option>)}</select></label>
  </div>
  <label>Search<input type="search" value={draft.q} maxLength={120} placeholder="Merchant or narration" onChange={e=>change("q",e.target.value)}/></label>
  <div className="filter-actions"><span className="filter-dirty muted" role="status">{dirty?"Unapplied changes":""}</span><button className="primary">Apply filters</button><button type="button" className="text-action" onClick={()=>{const next=defaultReportFilter();setDraft(next);resetWorkspaceFilter()}}>Reset</button></div>
 </form>

 {activeFilters.length>0&&<div className="active-filters" aria-label="Applied report filters">{activeFilters.map(k=><button type="button" className="filter-chip" key={k} aria-label={"Remove "+k+" filter"} onClick={()=>commitFilter({...filter,[k]:""})}>{k==="q"?"Search":k.charAt(0).toUpperCase()+k.slice(1)}: {filterLabel(k)} <span aria-hidden="true">×</span></button>)}</div>}
 {error&&<div role="alert" className="report-error">{error} <button className="secondary" onClick={()=>setRefresh(n=>n+1)}>Refresh</button></div>}
 {loading&&<LoadingState label="Loading financial report…" detail="Retrieving approved transactions and calculating totals for the selected filters." blocks={view==="transactions"?2:4}/>}

 {summary&&s&&<>
  <div className="scope-line"><span>Approved ledger · {summary.currency} · {s.first_date??"No dates"} to {s.last_date??"—"} · v{summary.version}</span><button className="secondary" onClick={()=>setRefresh(n=>n+1)}>Refresh</button></div>
  {view!=="transactions"&&<><div className="metric-grid" data-guide-target="metrics">
   {([["Net income",s.income],["Net expenses",s.netExpense],["Income less expenses",s.surplus],["Approved transactions",String(s.count)]] as const).map(([label,value],i)=><div className="metric" data-kind={i===0?"income":undefined} key={label}><span>{label}</span><strong>{i===3?value:fmt(summary.currency,value)}</strong><small>{i===0?"After linked income reversals":i===1?"After refunds and reversals":i===2?"Not a bank balance":"Canonical records in scope"}</small></div>)}</div>
   <div className="report-grid"><div className="panel"><div className="report-heading"><h2>Monthly activity</h2><button className="secondary" onClick={downloadMonthly}>Download monthly report</button></div><div className="legend"><span>Expenses</span><span>Income</span><span>Negative adjustments</span></div><Breakdown key={"monthly"+params(filter)} rows={summary.months.slice(-12)} currency={summary.currency} monthly onMonth={monthScope}/>{summary.monthsTruncated&&<p className="muted">Monthly history capped at 120 groups.</p>}</div>
   <div className="panel"><div className="report-heading"><h2>Expense breakdown</h2><select aria-label="Breakdown dimension" value={filter.dimension} onChange={e=>{const dimension=e.target.value;setDraft(old=>({...old,dimension}));setWorkspaceFilter({...filter,dimension})}}>{["category","merchant","account","payment","month"].map(v=><option key={v}>{v}</option>)}</select></div><Breakdown key={"groups"+params(filter)} rows={summary.breakdown} currency={summary.currency} dimension={filter.dimension} onDrilldown={dimensionDrilldown}/>{summary.breakdownTruncated&&<p>Only the first 100 groups are shown. Narrow the filters for full detail.</p>}</div></div>
   <div className="report-grid"><div className="panel"><h2>Explain my total</h2><dl className="metric-detail"><dt>Gross expenses (includes gateway fees)</dt><dd>{fmt(summary.currency,s.gross)}</dd><dt>Less refunds</dt><dd>{fmt(summary.currency,s.refunds)}</dd><dt>Less expense reversals</dt><dd>{fmt(summary.currency,s.reversals)}</dd><dt>Net expenses</dt><dd>{fmt(summary.currency,s.netExpense)}</dd><dt>Unallocated cash withdrawals (separate)</dt><dd>{fmt(summary.currency,s.cashOutflow)}</dd><dt>Neutral transfer/payment legs</dt><dd>{s.neutral_legs}</dd><dt>Merchant net income (separate)</dt><dd>{fmt(summary.currency,s.merchantIncome)}</dd><dt>Merchant fees (already in gross)</dt><dd>{fmt(summary.currency,s.merchantFees)}</dd></dl><p className="muted">Refund and reversal allocations inherit original categories. Category filters select allocated contributions, not duplicated whole transactions.</p></div><div className="panel"><h2>Needs review</h2><dl className="metric-detail"><dt>Pending normalized source rows</dt><dd>{summary.review.pending}</dd><dt>Absolute pending amount</dt><dd>{fmt(summary.currency,summary.review.pendingValue)}</dd><dt>Invalid / unknown amount rows</dt><dd>{summary.review.invalid}</dd><dt>Unprocessed documents</dt><dd>{summary.review.unprocessedDocuments}</dd></dl><p className="muted">{summary.review.scope}. Pending rows are not included in approved totals.</p><a href="#review" className="secondary">Review statements</a></div></div></>}

  {view==="analytics"&&<PlanningPanel key={"planning:"+summary.version+":"+refreshKey} mode={sessionMode} currency={summary.currency} load={async(month,currency,signal)=>{const range=monthRange(month);const result=await api<Summary>("/summary?"+params({...defaultReportFilter(),currency,...range}),signal);if(result.currency!==currency||result.version!==summary.version)throw Error("Ledger changed. Refresh reports before checking the budget.");return result.summary.netExpense}}/>}
  {view==="analytics"&&<SpendInsights key={params(filter)+":"+summary.version+":"+refresh+":"+refreshKey} currency={summary.currency} load={loadInsights}/>}
  {view==="analytics"&&<FxPreview key={params(filter)+":"+summary.version+":"+refresh+":"+refreshKey} currency={summary.currency} version={summary.version} scope={params(filter)} load={loadInsights}/>}

  {view==="analytics"&&!filter.account&&options&&<ConsolidatedReport key={"consolidated:"+params(filter)+":"+summary.version+":"+refresh+":"+refreshKey} currency={summary.currency} currencies={[...new Set([summary.currency,...options.accounts.map(a=>a.currency)])]} version={summary.version} scope={params({...filter,currency:""})} load={loadCurrency}/>}

  <div className="panel tracker-panel" data-guide-target="export" aria-busy={paging||!!exporting}>
   <div className="report-heading"><h2>{view==="transactions"?"Transactions":"Contributing transactions"}</h2><div className="document-actions">{view==="transactions"&&<a className="secondary" href="#documents">Record manual transaction</a>}<button className="secondary" disabled={!!exporting} onClick={()=>void download("csv")}>Export CSV</button><button className="secondary" disabled={!!exporting} onClick={()=>void download("xlsx")}>Export Excel</button></div></div>
   {exporting&&<><LoadingState label={exporting} detail="Preparing a consistent report snapshot."/><button className="secondary" onClick={()=>abort.current?.abort()}>Cancel export</button></>}
   <p className="muted">Signed account amount is the whole transaction. Scoped net expenses and income reflect the current filters. Edit categories in <a href="#rules">Rules & categories</a>.</p>

   {paging&&<LoadingState label="Loading transaction page…"/>}
   <div className="table-scroll tracker-table desktop-ledger-table" tabIndex={0} role="region" aria-label="Transaction evidence table">
    <table><thead><tr><th>Date / description</th><th>Merchant / category</th><th>Account / type</th><th>Signed amount</th><th>Scoped net expense</th><th>Scoped income</th><th>Evidence</th></tr></thead><tbody>
     {page?.rows.map(r=><tr key={r.id}>
      <td><span className="muted">{r.transaction_date}</span><br/>{r.effective_description??r.description}</td>
      <td>{r.merchants}<br/><span className="muted">{r.categories}</span></td>
      <td>{r.account_name}<br/><span className="muted">{r.type.replaceAll("_"," ")} · {r.payment_method}</span></td>
      <td className="money">{fmt(r.currency,r.amount)}</td>
      <td className="money">{fmt(r.currency,r.netExpense)}</td>
      <td className="money">{fmt(r.currency,r.income)}</td>
      <td><div className="document-actions"><button type="button" className="secondary" onClick={()=>openInspector(r,"evidence")}>{r.source_count} {r.source_count===1?"source":"sources"}</button>{view==="transactions"&&<button type="button" className="text-action" onClick={()=>openInspector(r,"edit")}>Edit / audit</button>}</div></td>
     </tr>)}
    </tbody></table>
   </div>

   {page&&page.rows.length>0&&<div className="mobile-tx-list" aria-label="Transactions list">
    {page.rows.map(r=><article className="mobile-tx-card" key={r.id}>
     <div className="mobile-tx-top">
      <div className="mobile-tx-title"><strong>{r.effective_description??r.description}</strong><span className="muted">{r.merchants}</span></div>
      <strong className="mobile-tx-amount">{fmt(r.currency,r.amount)}</strong>
     </div>
     <div className="mobile-tx-meta">
      <span className="status-badge" data-kind="neutral">{r.categories}</span>
      <span>{r.account_name}</span>
      <span>{r.transaction_date}</span>
     </div>
     <div className="mobile-tx-footer">
      <span className="muted">Net exp: {fmt(r.currency,r.netExpense)} · Inc: {fmt(r.currency,r.income)}</span>
      <div className="document-actions">
       <button type="button" className="secondary" onClick={()=>openInspector(r,"evidence")}>{r.source_count} {r.source_count===1?"source":"sources"}</button>
       {view==="transactions"&&<button type="button" className="text-action" onClick={()=>openInspector(r,"edit")}>Edit</button>}
      </div>
     </div>
    </article>)}
   </div>}

   {!page?.rows.length&&<div className="rich-empty"><p className="empty">No approved transactions match these filters. {activeFilters.length>0?<button type="button" className="text-action" onClick={()=>{const next=defaultReportFilter();setDraft(next);resetWorkspaceFilter()}}>Clear active filters</button>:<a href="#documents">Import a statement</a>}</p></div>}
   <div className="scope-line"><span>{s.count?offset+1:0}–{offset+(page?.rows.length??0)} of {s.count}</span><div className="document-actions">{offset>0&&<button className="secondary" disabled={paging} onClick={()=>void go(Math.max(0,offset-50))}>Previous page</button>}{page?.next!=null&&<button className="secondary" disabled={paging} onClick={()=>void go(page.next!)}>Next page</button>}</div></div>
  </div>
 </>}</>
 {inspector&&<EvidenceDrawer key={inspector.id} target={inspector} onClose={()=>setInspector(null)} onChanged={()=>setRefresh(n=>n+1)}/>}
 </section>;
}
