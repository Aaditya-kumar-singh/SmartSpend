import {useState,useRef,useEffect} from "react";
import {spendInsights,type InsightRow} from "../shared/spend-insights";
import {SuggestionLabel} from "./suggestion-ui";

export function SpendInsights({currency,load}:{currency:string;load:(signal:AbortSignal)=>Promise<InsightRow[]>}){
 const [result,setResult]=useState<ReturnType<typeof spendInsights>|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>active.current?.abort(),[]);
 async function run(){
  if(active.current)return;const a=new AbortController();active.current=a;setBusy(true);setResult(null);setError("");
  try{const rows=await load(a.signal);if(!a.signal.aborted)setResult(spendInsights(rows,currency))}
  catch(e){if(!a.signal.aborted)setError((e as Error).message)}
  finally{if(active.current===a){active.current=null;setBusy(false)}}
 }
 return <div className="panel insight-panel"><div className="report-heading"><h2>Spending insights</h2><button className="secondary" disabled={busy} onClick={()=>void run()}>Analyze filtered history</button></div>
 <p className="muted">Possible recurring payments and unusual purchases based on approved gross purchases in this currency and filter scope. These are suggestions, not confirmed subscriptions or fraud. Refunds and reversals are not deducted from individual charges.</p>
 {busy&&<p role="status">Analyzing history… <button className="secondary" onClick={()=>active.current?.abort()}>Cancel</button></p>}{error&&<p role="alert">{error}</p>}
 {result&&<><h3>Possible recurring payments ({result.recurring.length})</h3><p className="muted">At least three latest consecutive charges at the same merchant and account, 6–8 or 25–35 days apart, within 20% of the latest charge.</p>
 {result.recurring.length?<div className="table-scroll" role="region" aria-label="Possible recurring payments" tabIndex={0}><table><thead><tr><th>Merchant / account</th><th>Pattern</th><th>Latest charge</th></tr></thead><tbody>{result.recurring.slice(0,50).map((r,i)=><tr key={i}><td>{r.merchant}<br/><span className="muted">{r.account}</span></td><td><SuggestionLabel>Possible recurring pattern</SuggestionLabel><br/>{r.cadence} · {r.count} charges</td><td>{currency} {r.lastAmount}<br/>{r.lastDate}</td></tr>)}</tbody></table></div>:<p className="empty">No recurring pattern found in this scope.</p>}
 {result.recurring.length>50&&<p>Showing 50 latest patterns. Narrow filters to see more.</p>}
 <h3>Unusual purchases ({result.unusual.length})</h3><p className="muted">At least twice the median of the largest charges on the preceding 3–5 distinct purchase dates for the same merchant and account. Baseline shown rounded to currency precision.</p>
 {result.unusual.length?<div className="table-scroll" role="region" aria-label="Unusual purchases" tabIndex={0}><table><thead><tr><th>Merchant / account</th><th>Date / charge</th><th>Explanation</th></tr></thead><tbody>{result.unusual.slice(0,50).map(r=><tr key={r.id}><td>{r.merchant}<br/><span className="muted">{r.account}</span></td><td>{r.date}<br/>{currency} {r.amount}</td><td><SuggestionLabel review>Unusual amount · review</SuggestionLabel><br/>At least 2× median of {r.priorCount} prior days ({currency} {r.baseline})</td></tr>)}</tbody></table></div>:<p className="empty">No unusual purchases found; sparse history may prevent detection.</p>}
 {result.unusual.length>50&&<p>Showing 50 latest flags. Narrow filters to see more.</p>}</>}
 </div>
}
