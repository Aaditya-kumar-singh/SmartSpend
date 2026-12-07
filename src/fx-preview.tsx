import {useState,useRef,useEffect} from "react";
import {CURRENCY_EXPONENTS} from "../shared/money";
import {fxPreview,parseRates,fxCsv,type FxRow} from "../shared/fx-preview";
import {historicalRates,RATE_PROVIDER} from "../shared/historical-rates";
export function FxPreview({currency,version,scope,load}:{currency:string;version:number;scope:string;load:(signal:AbortSignal)=>Promise<FxRow[]>}){
 const [target,setTarget]=useState(currency==="INR"?"USD":"INR"),[source,setSource]=useState(""),[rates,setRates]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[result,setResult]=useState<ReturnType<typeof fxPreview>|null>(null);
 const active=useRef<AbortController|null>(null);useEffect(()=>()=>active.current?.abort(),[]);
 async function autoRates(){
  if(active.current)return;const a=new AbortController();active.current=a;setBusy(true);setError("");setResult(null);
  try{const rows=await load(a.signal),dates=rows.filter(r=>Number(r.netExpense)!==0||Number(r.income)!==0).map(r=>r.transaction_date),parsed=await historicalRates(currency,target,dates,a.signal);if(!a.signal.aborted){setSource(RATE_PROVIDER);setRates([...parsed].map(([date,rate])=>date+","+rate).join("\n"));setResult(fxPreview(rows,currency,target,parsed))}}
  catch(e){if(!a.signal.aborted)setError((e as Error).message)}finally{if(active.current===a){active.current=null;setBusy(false)}}
 }
 async function run(){
  if(active.current)return;setResult(null);setError("");
  let parsed:ReturnType<typeof parseRates>;
  try{if(!source.trim())throw Error("Enter the historical rate source");parsed=parseRates(rates)}catch(e){setError((e as Error).message);return}
  const a=new AbortController();active.current=a;setBusy(true);
  try{const rows=await load(a.signal);if(!a.signal.aborted)setResult(fxPreview(rows,currency,target,parsed))}
  catch(e){if(!a.signal.aborted)setError((e as Error).message)}
  finally{if(active.current===a){active.current=null;setBusy(false)}}
 }
 function download(){if(!result?.totals)return;const url=URL.createObjectURL(new Blob([fxCsv(result,currency,target,source,version,scope)],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="smartspend-fx-"+currency+"-"+target+"-v"+version+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 return <div className="panel fx-panel"><h2>Historical currency conversion</h2><p className="muted">Optional estimate for filtered {currency} transactions only. Fetch historical reference rates or enter independently verified rates as target currency units per one {currency}. Exact transaction-date rates are required; no live-rate fallback. Original ledger totals stay unchanged.</p>
 <form onSubmit={e=>{e.preventDefault();void run()}}>
 <div className="filter-bar"><label>Target currency<select disabled={busy} value={target} onChange={e=>{setTarget(e.target.value);setResult(null)}}>{Object.keys(CURRENCY_EXPONENTS).filter(c=>c!==currency).map(c=><option key={c}>{c}</option>)}</select></label>
 <label>Historical rate source<input disabled={busy} maxLength={200} required value={source} onChange={e=>{setSource(e.target.value);setResult(null)}} placeholder="Provider or statement reference"/></label></div>
 <label>Historical rates (date, rate per line)<textarea disabled={busy} rows={5} maxLength={500000} value={rates} onChange={e=>{setRates(e.target.value);setResult(null)}} placeholder="YYYY-MM-DD,rate"/></label>
 <p className="muted">Automatic lookup shares only currency pair and dates with Frankfurter; rates must match the transaction dates exactly.</p><div className="document-actions"><button className="primary" disabled={busy}>Calculate conversion</button><button className="secondary" type="button" disabled={busy} onClick={()=>void autoRates()}>Fetch historical rates</button>{busy&&<button className="secondary" type="button" onClick={()=>active.current?.abort()}>Cancel</button>}</div></form>
 {busy&&<p role="status">Calculating from approved transactions…</p>}{error&&<p role="alert">{error}</p>}
 {result&&!result.totals&&<p role="alert">No converted totals: missing rates for {result.missing.length} date(s). {result.missing.slice(0,20).join(", ")}{result.missing.length>20?" …":""}</p>}
 {result?.totals&&<><dl className="metric-detail"><dt>Converted net expenses</dt><dd>{target} {result.totals.expense}</dd><dt>Converted net income</dt><dd>{target} {result.totals.income}</dd></dl><p className="muted">Per-transaction half-even rounding; reference and manually entered rates can differ from actual settlement rates. Does not combine other currencies or change ledger values.</p><button className="secondary" onClick={download}>Download conversion details</button></>}
 </div>
}
