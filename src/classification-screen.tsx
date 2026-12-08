import {apiFetch} from "./auth-client";
import {LoadingState} from "./workspace-guide";
import {SuggestionNote} from "./suggestion-ui";
import {loadAccounts} from "./account-list";
import {useEffect,useMemo,useState} from "react";
import {normalizeText,type Rule,type Suggestion} from "../shared/classification";

type Category={id:string;name:string;archived:number};
type Settings={version:number;categories:Category[];rules:Rule[]};
type Row={id:string;revision:number;transaction_revision:number;source:string|null;category_id:string|null;merchant:string|null;explanation:string|null;description:string;type:string;account_id:string;account_name:string;amount:string;currency:string;transaction_date:string;payment_method:string;suggestion:Suggestion};
type Preview={version:number;rows:Row[];next:number|null};

async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await apiFetch("/api/v1/classification"+path,{method:body===undefined?"GET":"POST",headers:body===undefined?{}:{"Content-Type":"application/json","X-SmartSpend-Request":"1"},body:body===undefined?undefined:JSON.stringify(body),cache:"no-store"});
 if(!r.ok){const e=await r.json().catch(()=>({})) as {code?:string};throw Error(e.code??"Request failed")}return r.json()
}

export function ClassificationScreen({refreshKey,onChange}:{refreshKey:number;onChange:()=>void}){
 const [settings,setSettings]=useState<Settings|null>(null),[preview,setPreview]=useState<Preview|null>(null),[offset,setOffset]=useState(0),[selected,setSelected]=useState<string[]>([]),[accounts,setAccounts]=useState<{id:string;name:string}[]>([]),[error,setError]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const [category,setCategory]=useState(""),[merchant,setMerchant]=useState(""),[reason,setReason]=useState(""),[newCategory,setNewCategory]=useState("");
 const [pattern,setPattern]=useState(""),[mode,setMode]=useState<"exact"|"contains">("contains"),[ruleType,setRuleType]=useState("purchase"),[account,setAccount]=useState(""),[priority,setPriority]=useState("50"),[ruleCategory,setRuleCategory]=useState(""),[ruleMerchant,setRuleMerchant]=useState(""),[ruleReason,setRuleReason]=useState("");

 const [loading,setLoading]=useState(true);
 async function load(at=offset){setLoading(true);try{const [s,p,a]=await Promise.all([api<Settings>("/settings"),api<Preview>("/preview?offset="+at),loadAccounts()]);setSettings(s);setPreview(p);setAccounts(a);setOffset(at);setSelected([])}finally{setLoading(false)}}
 useEffect(()=>{void load().catch(e=>setError(e.message))},[refreshKey]);

 const cats=settings?.categories.filter(c=>!c.archived)??[];
 const categoryName=(id:string|null)=>settings?.categories.find(c=>c.id===id)?.name??"Uncategorized";
 const current=preview?.rows.filter(r=>selected.includes(r.id))??[];
 const options=(allowEmpty=true)=><>{allowEmpty&&<option value="">Select category</option>}{cats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</>;

 async function act(work:()=>Promise<unknown>,done:string){setBusy(true);setError("");setMessage("");try{await work();await load();setMessage(done);onChange()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function apply(kind:"suggested"|"manual"){
  if(!preview)return;
  await act(()=>api("/apply",{id:crypto.randomUUID(),version:preview.version,rows:current.map(r=>({id:r.id,revision:r.revision,transactionRevision:r.transaction_revision})),mode:kind,...(kind==="manual"?{categoryId:category,...(merchant.trim()?{merchant:merchant.trim()}:{})}:{}),reason}),"Classification saved.");
 }

 function learn(row:Row){setPattern(row.description.slice(0,120));setMode("exact");setRuleType(row.type);setAccount(row.account_id);setRuleCategory(row.category_id??row.suggestion.categoryId);setRuleMerchant(row.merchant??row.suggestion.merchant??"");setRuleReason("Learn from reviewed transaction");setMessage("Rule form populated. Review and save it explicitly.")}

 const rulePreview=useMemo(()=>{
  const normPat=normalizeText(pattern);
  if(!normPat||normPat.length<2)return null;
  const rows=preview?.rows??[];
  const matching=rows.filter(r=>{
   if(r.type!==ruleType)return false;
   if(account&&r.account_id!==account)return false;
   const t=normalizeText(r.description);
   return mode==="exact"?t===normPat:(" "+t+" ").includes(" "+normPat+" ");
  });
  const prioNum=Number(priority)||50;
  const conflicts=(settings?.rules??[]).filter(r=>r.enabled&&r.type===ruleType&&r.priority===prioNum&&(!r.account_id||!account||r.account_id===account)&&normalizeText(r.pattern)===normPat);
  return {matching,conflicts};
 },[pattern,mode,ruleType,account,priority,preview,settings]);

 return <section className="preview-section classification-screen" aria-label="Categorization" aria-busy={loading||busy}>
  <h2>Categorization</h2>
  <p className="muted">Suggestions use deterministic evidence, not calibrated probability scores. Rule-backed suggestions and uncertain candidates are labeled; review before applying. Amounts, dates and financial types never change here.</p>
  {error&&<p role="alert" className="report-error">{error}</p>}{message&&<p role="status" className="mapping-note">{message}</p>}

  <div className="panel mapping-form" data-guide-target="classify">
   <h3>Review and classify transactions</h3>{loading&&<LoadingState label="Loading categories and suggestions…"/>}{busy&&<LoadingState label="Saving classification…"/>}
   <p className="muted">Select up to 10 rows on this page. Manual corrections take precedence over future suggestions.</p>
   <div className="table-scroll" role="region" aria-label="Transaction classification table" tabIndex={0}><table><thead><tr><th>Select</th><th>Transaction</th><th>Saved category</th><th>Suggestion</th><th>Rule</th></tr></thead><tbody>{preview?.rows.map(r=><tr key={r.id}><td><input type="checkbox" aria-label={"Select "+r.description} checked={selected.includes(r.id)} onChange={e=>setSelected(old=>e.target.checked?[...old,r.id]:old.filter(x=>x!==r.id))}/></td><td>{r.description}<br/><span className="muted">{r.transaction_date} · {r.account_name} · {r.currency} {r.amount} · {r.type}</span></td><td>{categoryName(r.category_id)}<br/>{r.merchant??"—"}<br/><span className="muted">{r.source??"Not reviewed"}{r.explanation?" · "+r.explanation:""}</span></td><td className="suggestion-cell"><SuggestionNote review={r.suggestion.review} title={r.suggestion.review?"Suggestion · needs review":"Rule-backed suggestion"}><strong>{categoryName(r.suggestion.categoryId)} · {r.suggestion.merchant??"Unknown merchant"}</strong>{r.suggestion.paymentMethod} · {r.suggestion.explanation}{r.source==="manual"&&<p>Manual classification retained.</p>}</SuggestionNote></td><td>{["purchase","purchase_refund","gateway_sale","gateway_refund"].includes(r.type)&&<button className="secondary" onClick={()=>learn(r)}>Learn rule</button>}</td></tr>)}</tbody></table></div>
   {!loading&&!error&&preview?.rows.length===0&&<p className="empty">No approved transactions to classify.</p>}
   <div className="document-actions">{offset>0&&<button className="secondary" onClick={()=>void load(Math.max(0,offset-10)).catch(e=>setError(e.message))}>Previous classification page</button>}{preview?.next!=null&&<button className="secondary" onClick={()=>void load(preview.next!).catch(e=>setError(e.message))}>Next classification page</button>}</div>
   <div className="mapping-grid"><label>Classification reason<input value={reason} maxLength={300} onChange={e=>setReason(e.target.value)}/></label><label>Manual category<select value={category} onChange={e=>setCategory(e.target.value)}>{options()}</select></label><label>Merchant override (optional)<input value={merchant} maxLength={80} onChange={e=>setMerchant(e.target.value)} placeholder="Keep saved merchant if empty"/></label></div>
   <div className="reason-presets">
    {["Verified merchant category","Confirmed recurring spend","Manual classification correction"].map(p=><button type="button" key={p} className="preset-chip" onClick={()=>setReason(p)}>{p}</button>)}
   </div>
   <p>{current.length} selected</p>
   <div className="document-actions"><button className="secondary suggestion-action" disabled={busy||loading||!current.length||current.some(r=>r.suggestion.review||r.source==="manual")||reason.trim().length<3} onClick={()=>void apply("suggested")}>Apply selected suggestions</button><button className="primary" disabled={busy||loading||!current.length||!category||reason.trim().length<3} onClick={()=>void apply("manual")}>Apply manual category</button></div>
  </div>

  <div className="panel mapping-form">
   <h3>Categories</h3>
   <form onSubmit={e=>{e.preventDefault();void act(()=>api("/categories",{id:crypto.randomUUID(),name:newCategory}),"Category created.").then(()=>setNewCategory(""))}}><label>New category<input required value={newCategory} maxLength={80} onChange={e=>setNewCategory(e.target.value)}/></label><button className="secondary" disabled={busy||loading||!newCategory.trim()}>Create category</button></form>
   <div className="category-list">{settings?.categories.map(c=><div className="document-row" key={c.id}><span>{c.name}{c.archived?" (archived)":""}</span>{c.id.length===36&&!c.archived&&<button className="secondary" disabled={busy} onClick={()=>void act(()=>api("/categories/"+c.id+"/archive",{}),"Category archived; existing assignments retained.")}>Archive</button>}</div>)}</div>
  </div>

  <div className="panel mapping-form" data-guide-target="rules">
   <h3>Reusable classification rules</h3>
   <p className="muted">Saving a rule changes suggestions, not existing assignments. Preview its matches above and explicitly apply selected rows. Higher priority wins; equal-priority conflicts need review.</p>
   <form onSubmit={e=>{e.preventDefault();void act(()=>api("/rules",{id:crypto.randomUUID(),pattern,mode,accountId:account||null,type:ruleType,priority:Number(priority),categoryId:ruleCategory||null,merchant:ruleMerchant.trim()||null,reason:ruleReason}),"Rule saved. Review the updated suggestions.")}}>
    <div className="mapping-grid"><label>Narration pattern<input required minLength={3} maxLength={120} value={pattern} onChange={e=>setPattern(e.target.value)}/></label><label>Match mode<select value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="contains">Whole phrase</option><option value="exact">Exact normalized narration</option></select></label><label>Rule account<select value={account} onChange={e=>setAccount(e.target.value)}><option value="">All accounts</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>Economic type<select value={ruleType} onChange={e=>setRuleType(e.target.value)}>{["purchase","purchase_refund","gateway_sale","gateway_refund"].map(t=><option key={t}>{t}</option>)}</select></label><label>Priority<input type="number" min={1} max={100} value={priority} onChange={e=>setPriority(e.target.value)} required/></label><label>Rule category<select value={ruleCategory} onChange={e=>setRuleCategory(e.target.value)}><option value="">Alias only</option>{options(false)}</select></label><label>Canonical merchant<input value={ruleMerchant} maxLength={80} onChange={e=>setRuleMerchant(e.target.value)}/></label><label>Rule reason<input required minLength={3} maxLength={300} value={ruleReason} onChange={e=>setRuleReason(e.target.value)}/></label></div>
    {rulePreview&&<div className="rule-preview-box" role="status">
     <strong>Live rule match preview:</strong> {rulePreview.matching.length} matching transaction{rulePreview.matching.length===1?"":"s"} on current page
     {rulePreview.conflicts.length>0&&<span className="status-badge" data-kind="blocked">Potential priority {priority} overlap — review existing rule</span>}
     {rulePreview.matching.slice(0,3).map(m=><div key={m.id} className="muted">• {m.transaction_date} · {m.description} ({m.currency} {m.amount})</div>)}
    </div>}
    <button className="primary" disabled={busy||loading||(!ruleCategory&&!ruleMerchant.trim())}>Save rule</button>
   </form>
   {settings?.rules.map(r=><div className="document-row" key={r.id}><div className="document-name"><strong>{r.pattern} · {r.mode} · priority {r.priority}</strong><span>{r.type} · {r.account_id?accounts.find(a=>a.id===r.account_id)?.name??"Scoped account":"All accounts"} · {r.category_id?categoryName(r.category_id):"Alias only"} · {r.merchant_name??"No merchant"} · {r.enabled?"Enabled":"Disabled"}</span></div>{!!r.enabled&&<button className="secondary" disabled={busy} onClick={()=>void act(()=>api("/rules/"+r.id+"/disable",{}),"Rule disabled.")}>Disable rule</button>}</div>)}
  </div>
 </section>;
}
