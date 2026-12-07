import {useEffect,useRef,useState} from "react";
import {CURRENCY_EXPONENTS} from "../shared/money";
import {historicalRates,RATE_PROVIDER} from "../shared/historical-rates";
import {consolidate,consolidatedCsv} from "../shared/consolidated-fx";
import type {FxRow} from "../shared/fx-preview";
export function ConsolidatedReport({currency,currencies,version,scope,load}:{currency:string;currencies:string[];version:number;scope:string;load:(currency:string,signal:AbortSignal)=>Promise<FxRow[]>}){
 const [target,setTarget]=useState(currency),[busy,setBusy]=useState(false),[error,setError]=useState(""),[result,setResult]=useState<ReturnType<typeof consolidate>|null>(null);
 const active=useRef<AbortController|null>(null);useEffect(()=>()=>active.current?.abort(),[]);
 async function run(){
  if(active.current)return;const a=new AbortController();active.current=a;setResult(null);setError("");setBusy(true);
  try{const parts=[];for(const source of [...new Set(currencies)].sort()){const rows=await load(source,a.signal);const dates=rows.filter(r=>Number(r.netExpense)!==0||Number(r.income)!==0).map(r=>r.transaction_date);const rates=await historicalRates(source,target,dates,a.signal);parts.push({currency:source,rows,rates})}if(!a.signal.aborted)setResult(consolidate(parts,target))}
  catch(e){if(!a.signal.aborted)setError((e as Error).message)}finally{if(active.current===a){active.current=null;setBusy(false)}}
 }
 function download(){if(!result?.totals)return;const url=URL.createObjectURL(new Blob([consolidatedCsv(result,target,RATE_PROVIDER,version,scope)],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="smartspend-consolidated-"+target+"-v"+version+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 return <div className="panel"><h2>Consolidated currency report</h2><p className="muted">Estimate net income and expenses across the selected report filters, all account currencies, in one reference currency. Original ledger amounts and currency reports remain unchanged. This is not a bank balance. Explicitly requesting rates sends only currency pairs and date ranges to Frankfurter; no amounts, account identifiers or descriptions.</p>
 <label>Consolidated reporting currency<select value={target} disabled={busy} onChange={e=>{setTarget(e.target.value);setResult(null)}}>{Object.keys(CURRENCY_EXPONENTS).map(c=><option key={c}>{c}</option>)}</select></label>
 <div className="document-actions"><button className="primary" type="button" disabled={busy} onClick={()=>void run()}>Calculate consolidated report</button>{busy&&<button className="secondary" onClick={()=>active.current?.abort()}>Cancel</button>}</div>
 {busy&&<p role="status">Collecting versioned transactions and historical rates…</p>}{error&&<p role="alert" className="error">{error}</p>}
 {result&&!result.totals&&<p role="alert">No consolidated totals: missing {result.missing.length} exact-date rates. {result.missing.slice(0,8).map(x=>x.currency+" "+x.date).join(", ")}</p>}
 {result?.totals&&<><dl className="metric-detail"><dt>Converted expenses</dt><dd>{target} {result.totals.expense}</dd><dt>Converted income</dt><dd>{target} {result.totals.income}</dd><dt>Income less expenses</dt><dd>{target} {result.totals.surplus}</dd></dl><div className="table-scroll" role="region" aria-label="Consolidated currency breakdown" tabIndex={0}><table><thead><tr><th>Source currency</th><th>Transactions</th><th>Converted expenses ({target})</th><th>Converted income ({target})</th></tr></thead><tbody>{result.breakdown.map(r=><tr key={r.currency}><td>{r.currency}</td><td>{r.count}</td><td>{r.expense}</td><td>{r.income}</td></tr>)}</tbody></table></div><p className="muted">Source: {RATE_PROVIDER}. Exact transaction dates only, per-transaction half-even rounding, ledger v{version}. Reference rates can differ from your actual conversion.</p><button className="secondary" onClick={download}>Download consolidated report</button></>}
 </div>
}
