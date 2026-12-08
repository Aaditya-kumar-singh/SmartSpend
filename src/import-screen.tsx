import { useEffect,useRef,useState } from "react";
import { findHeader } from "../shared/mapping";
import {LoadingState} from "./workspace-guide";
import {DiscardDialog} from "./discard-dialog";
import {SuggestionNote} from "./suggestion-ui";
import {ManualEntryForm} from "./manual-entry";
import { OriginalPreview } from "./original-preview";
import { NormalizationScreen, LedgerList } from "./normalization-screen";
import { ReconciliationScreen } from "./reconciliation-screen";
import { ClassificationScreen } from "./classification-screen";
import { importFile,listDocuments,preview,resumeDocument,downloadOriginal,discardDocument,storageUsage,type StorageUsage,type DocumentInfo,type Preview } from "./import-client";
import { DOCUMENT_STAGES,documentStageIndex,formatLocator } from "./workspace-state";
import {ModuleUnavailableError,recoveryMessage} from "./module-recovery";

function prettyStatus(status:string){
 return status==="needs_mapping"?"Ready for mapping":status==="verified"?"Source verified":status==="uploading"?"Upload incomplete":status.replaceAll("_"," ");
}

function statusKind(status:string):"verified"|"pending"|"blocked"|"neutral"{
 if(status==="committed")return "verified";
 if(status==="uploading")return "blocked";
 if(["needs_mapping","preview_ready","partially_committed","processing"].includes(status))return "pending";
 return "neutral";
}

function DocumentStepper({status}:{status:string}){
 const activeIdx=documentStageIndex(status);
 return <ol className="doc-stepper" aria-label="Document verification stages">
  {DOCUMENT_STAGES.map((stage,idx)=>{
   const state=status==="committed"||idx<activeIdx?"done":idx===activeIdx?"current":"upcoming";
   return <li key={stage.id} className="doc-step" data-state={state} aria-current={state==="current"?"step":undefined}>
    <span className="doc-step-dot" aria-hidden="true">{state==="done"?"✓":idx+1}</span>
    <span>{stage.label}</span>
   </li>;
  })}
 </ol>;
}

export function ImportScreen({view,onUpdate}:{view:string;onUpdate:()=>void}){
 const [docs,setDocs]=useState<DocumentInfo[]>([]),[active,setActive]=useState<Preview|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(""),[results,setResults]=useState<string[]>([]);
 const controller=useRef<AbortController|null>(null),previewRequest=useRef<AbortController|null>(null),previewHeading=useRef<HTMLHeadingElement>(null);
 const [dragging,setDragging]=useState(false),dragDepth=useRef(0);
 const [moduleUnavailable,setModuleUnavailable]=useState(false);
 const [previewBusy,setPreviewBusy]=useState(false),[previewOffset,setPreviewOffset]=useState(0),[previewError,setPreviewError]=useState(""),[original,setOriginal]=useState<DocumentInfo|null>(null),[mappingSource,setMappingSource]=useState<Preview|null>(null),[discardTarget,setDiscardTarget]=useState<DocumentInfo|null>(null);
 const [workbenchTab,setWorkbenchTab]=useState<"raw"|"pdf">("raw");
 const [ledgerRefresh,setLedgerRefresh]=useState(0),[reviewNotice,setReviewNotice]=useState<{id:string;text:string}|null>(null);
 const [docCursors,setDocCursors]=useState<(string|null)[]>([null]),[docNext,setDocNext]=useState<string|null>(null),[docsLoading,setDocsLoading]=useState(true),[usage,setUsage]=useState<StorageUsage|null>(null),[documentsError,setDocumentsError]=useState(""),[downloading,setDownloading]=useState<string|null>(null);
 const docsRequest=useRef<AbortController|null>(null),discardRunning=useRef(false);
 const [discardError,setDiscardError]=useState(""),[discardNotice,setDiscardNotice]=useState("");

 async function refresh(cursors:(string|null)[]=[null]){
  docsRequest.current?.abort();const a=new AbortController();docsRequest.current=a;setDocsLoading(true);setDocumentsError("");
  try{const [r,u]=await Promise.all([listDocuments(a.signal,cursors.at(-1)??null),storageUsage(a.signal).catch(()=>null)]);if(!a.signal.aborted){setUsage(u);setDocs(r.documents);setDocNext(r.next);setDocCursors(cursors)}}
  catch(e){if(!a.signal.aborted){setDocumentsError((e as Error).message);throw e}}finally{if(!a.signal.aborted)setDocsLoading(false)}
 }

 useEffect(()=>()=>{controller.current?.abort();previewRequest.current?.abort();docsRequest.current?.abort()},[]);
 useEffect(()=>{if(view==="documents")void refresh().catch(e=>setError(String(e.message)));return()=>docsRequest.current?.abort()},[view]);
 useEffect(()=>{if(view!=="documents"){previewRequest.current?.abort();setOriginal(null);setPreviewBusy(false);if(!discardRunning.current)setDiscardTarget(null)}},[view]);

 async function show(doc:DocumentInfo,offset=0,focus=false){
  previewRequest.current?.abort();const abort=new AbortController();previewRequest.current=abort;setPreviewBusy(true);setPreviewError("");
  try{
   const p=await preview(doc.id,offset,abort.signal);
   if(abort.signal.aborted||previewRequest.current!==abort)return;
   setActive(p);setPreviewOffset(offset);setWorkbenchTab("raw");setOriginal(old=>old?.id===p.document.id?old:null);
   if(offset===0)setMappingSource(p);
   if(focus)requestAnimationFrame(()=>{if(previewRequest.current===abort&&!abort.signal.aborted){previewHeading.current?.focus({preventScroll:true});previewHeading.current?.scrollIntoView({block:"start",behavior:"auto"})}});
  }catch(e){if(!abort.signal.aborted&&previewRequest.current===abort)setPreviewError(e instanceof Error?e.message:"Preview failed")}
  finally{if(previewRequest.current===abort)setPreviewBusy(false)}
 }

 async function run(files:File[]){
  if(!files.length||busy||moduleUnavailable)return;if(files.length>10){setError("Select at most 10 files.");return}
  const abort=new AbortController();controller.current=abort;setBusy(true);setError("");setResults([]);
  try{
   for(const file of files){
    if(abort.signal.aborted)break;
    try{const doc=await importFile(file,m=>setMessage(file.name+": "+m),abort.signal);setResults(old=>[...old,file.name+": ready for mapping"]);await show(doc)}
    catch(e){setResults(old=>[...old,file.name+": "+(e instanceof Error?e.message:"Import failed")]);if(e instanceof ModuleUnavailableError){setModuleUnavailable(true);abort.abort();break}}
   }
  }finally{setBusy(false);setMessage(abort.signal.aborted?"Import paused. Reselect a file or resume a verified source.":"Import batch finished.");await refresh().catch(e=>setError(e.message));onUpdate()}
 }

 async function resume(doc:DocumentInfo){
  if(busy||moduleUnavailable)return;const abort=new AbortController();controller.current=abort;setBusy(true);setError("");
  try{const done=await resumeDocument(doc,setMessage,abort.signal);await show(done);setMessage("Source rows ready for mapping.")}
  catch(e){if(e instanceof ModuleUnavailableError)setModuleUnavailable(true);setError(e instanceof Error?e.message:"Resume failed");setMessage("Import interrupted. Verified original retained.")}
  finally{setBusy(false);await refresh().catch(e=>setError(e.message));onUpdate()}
 }

 async function discard(){
  if(!discardTarget||busy||discardRunning.current)return;
  const doc=discardTarget;discardRunning.current=true;setBusy(true);setDiscardError("");setDiscardNotice("");setError("");
  try{
   await discardDocument(doc);previewRequest.current?.abort();setPreviewBusy(false);
   if(active?.document.id===doc.id){setActive(null);setMappingSource(null)}
   if(original?.id===doc.id)setOriginal(null);
   setDocs(old=>old.filter(d=>d.id!==doc.id));setDiscardTarget(null);setDiscardNotice("Discarded "+doc.filename+".");setResults([]);setLedgerRefresh(n=>n+1);onUpdate();await refresh().catch(e=>setError(e.message));
  }catch(e){
   const code=e instanceof Error?e.message:"Discard failed";
   setDiscardError(code==="DISCARD_PROTECTED_OR_STALE"?"This statement changed or contains protected financial history. Close this popup and review the refreshed document list.":"Could not confirm deletion. Close this popup and check the refreshed document list before trying again.");await refresh().catch(()=>{});
  }finally{discardRunning.current=false;setBusy(false)}
 }

 async function download(doc:DocumentInfo){
  if(downloading)return;setDownloading(doc.id);setError("");
  try{const file=await downloadOriginal(doc);const url=URL.createObjectURL(file);const a=document.createElement("a");a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  catch(e){setError(e instanceof Error?e.message:"Download failed")}finally{setDownloading(null)}
 }

 const suggested=mappingSource&&active?.document.id===mappingSource.document.id&&active.document.revision===mappingSource.document.revision?findHeader(mappingSource.rows):null;
 const suggestedId=suggested&&mappingSource?.rows.find(r=>r===suggested.row)?.id;
 const isPdf=active?.document.mime==="application/pdf";

 return <><section hidden={view!=="documents"} className="import-area" aria-labelledby="import-heading">
  <div className="section-heading"><div><h2 id="import-heading">Import statements</h2><p className="muted">CSV, XLS, XLSX or PDF (text or supported English scans). Up to 5 MiB each. Original files are retained.</p></div></div>
  <div className="panel upload-panel" data-guide-target="upload" aria-busy={busy} data-dragging={dragging&&!busy} onDragEnter={e=>{if(!e.dataTransfer.types.includes("Files"))return;e.preventDefault();dragDepth.current++;if(!busy)setDragging(true)}} onDragOver={e=>{if(!e.dataTransfer.types.includes("Files"))return;e.preventDefault();e.dataTransfer.dropEffect=busy?"none":"copy"}} onDragLeave={e=>{e.preventDefault();dragDepth.current=Math.max(0,dragDepth.current-1);if(!dragDepth.current)setDragging(false)}} onDrop={e=>{e.preventDefault();dragDepth.current=0;setDragging(false);if(!busy)void run(Array.from(e.dataTransfer.files))}}>
   <div className="upload-drop-title"><div className="upload-drop-icon" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V3M7 8l5-5 5 5M4 16v5h16v-5"/></svg></div><div><label htmlFor="statement-files" className="upload-label">Choose statement files</label><p className="muted">{dragging&&!busy?"Drop files to begin import":"Drag and drop here, or choose files below"}</p></div></div>
   <input id="statement-files" type="file" multiple accept=".csv,.xls,.xlsx,.pdf" disabled={busy||moduleUnavailable} onChange={e=>{const files=Array.from(e.currentTarget.files??[]);e.currentTarget.value="";void run(files)}}/>
   <p className="muted">Extraction runs in your browser. Review source rows before any ledger approval.</p>
   {usage&&<div className="mapping-note" aria-label="Workspace storage usage"><p>Originals: {(usage.usage.source_bytes/1048576).toFixed(2)} / {usage.limits.source_bytes/1048576} MiB · Extracted evidence: {(usage.usage.raw_bytes/1048576).toFixed(2)} / {usage.limits.raw_bytes/1048576} MiB</p><p>Source rows: {usage.usage.raw_rows.toLocaleString()} / {usage.limits.raw_rows.toLocaleString()} · Approved ledger capacity: {usage.usage.canonical_rows.toLocaleString()} / {usage.limits.canonical_rows.toLocaleString()}</p></div>}
   {busy&&!discardTarget&&<button type="button" className="secondary" onClick={()=>controller.current?.abort()}>Pause import</button>}
   {busy&&!discardTarget?<LoadingState label={message||"Processing statement…"} detail="Original evidence is retained. You can pause an import and resume a verified source."/>:message&&<p role="status" className="progress-text">{message}</p>}
   {results.length>0&&<ul className="results">{results.map((r,i)=><li key={i}>{r}</li>)}</ul>}
   {error&&<p role="alert" className="error">{error}</p>}
   {moduleUnavailable&&<div className="mapping-note" role="alert"><strong>Application update or connection issue</strong><p>{recoveryMessage}</p><button type="button" className="primary" disabled={busy||docsLoading} onClick={()=>location.reload()}>Reload application</button></div>}
  </div>

  <ManualEntryForm disabled={busy||moduleUnavailable} onImport={file=>run([file])}/>
  <h2 className="list-heading">Documents</h2>
  <div className="document-actions"><button className="secondary" disabled={busy||docsLoading||docCursors.length<=1} onClick={()=>void refresh(docCursors.slice(0,-1)).catch(e=>setError(e.message))}>Previous documents</button><span role="status">{docsLoading?"Loading documents…":"Page "+docCursors.length+" · "+docs.length+" documents"}</span><button className="secondary" disabled={busy||docsLoading||!docNext} onClick={()=>{if(docNext)void refresh([...docCursors,docNext]).catch(e=>setError(e.message))}}>Next documents</button><button className="secondary" data-discard-focus disabled={busy||docsLoading} onClick={()=>void refresh().catch(e=>setError(e.message))}>Refresh documents</button></div>
  {discardNotice&&<p role="status" className="mapping-note">{discardNotice}</p>}
  {discardTarget&&view==="documents"&&<DiscardDialog key={discardTarget.id} document={discardTarget} busy={busy} error={discardError} onCancel={()=>{if(!discardRunning.current)setDiscardTarget(null)}} onConfirm={()=>void discard()}/>}

  <div className="panel documents-panel" data-guide-target="documents" aria-busy={docsLoading}>
   {docsLoading?<LoadingState label="Loading documents…" blocks={2}/>:documentsError?<div role="alert"><p>{documentsError}</p><button className="secondary" onClick={()=>void refresh().catch(()=>{})}>Retry documents</button></div>:docs.length===0?<div className="rich-empty"><p className="empty">No uploaded documents yet. Select a CSV, Excel workbook, or bank PDF above to inspect raw rows and confirm column mappings.</p></div>:docs.map(doc=><div className="document-row" data-selected={active?.document.id===doc.id} key={doc.id}>
    <div className="document-name">
     <div className="doc-title-line"><strong>{doc.filename}</strong><span className="status-badge" data-kind={statusKind(doc.status)}>{prettyStatus(doc.status)}</span></div>
     <span className="muted">{(doc.byte_size/1024).toFixed(1)} KiB · Revision {doc.revision}</span>
     <DocumentStepper status={doc.status}/>
    </div>
    <div className="document-actions">
     {doc.sha256&&<button className="secondary" disabled={busy||!!downloading} onClick={()=>void download(doc)}>{downloading===doc.id?"Preparing original…":"Download original"}</button>}
     {doc.sha256&&doc.mime==="application/pdf"&&<button className="secondary" disabled={busy} onClick={()=>{setOriginal(doc);if(active?.document.id===doc.id)setWorkbenchTab("pdf")}}>View PDF</button>}
     {doc.sha256&&doc.status==="verified"&&<button className="secondary" disabled={busy||moduleUnavailable} onClick={()=>void resume(doc)}>Resume</button>}
     <button className="secondary" disabled={busy||previewBusy||!doc.sha256} onClick={()=>void show(doc,0,true)}>Preview rows</button>
     {!["partially_committed","committed"].includes(doc.status)&&<button className="secondary danger" disabled={busy} onClick={()=>{setDiscardError("");setDiscardNotice("");setDiscardTarget(doc)}}>Discard</button>}
    </div>
   </div>)}
  </div>

  {original&&(!active||active.document.id!==original.id)&&<OriginalPreview key={original.id} document={original} onClose={()=>setOriginal(null)}/>}
  {previewBusy&&<LoadingState label="Loading source preview…" detail="Retrieving preserved statement rows."/>}{previewError&&<p role="alert" className="error">Preview failed: {previewError}</p>}

  {active&&<section className="preview-section workbench-section" aria-label="Source preview">
   <div className="section-heading">
    <div>
     <h2 ref={previewHeading} tabIndex={-1}>Source preview — {active.document.filename}</h2>
     <DocumentStepper status={active.document.status}/>
    </div>
    <div className="document-actions">
     {isPdf&&<div className="workbench-tabs" role="tablist" aria-label="Source reference view">
      <button type="button" role="tab" aria-selected={workbenchTab==="raw"} className="drawer-tab" onClick={()=>setWorkbenchTab("raw")}>Raw extracted rows</button>
      <button type="button" role="tab" aria-selected={workbenchTab==="pdf"} className="drawer-tab" onClick={()=>{setWorkbenchTab("pdf");setOriginal(active.document)}}>Original PDF</button>
     </div>}
     <button className="secondary" onClick={()=>{previewRequest.current?.abort();setPreviewBusy(false);setActive(null);setOriginal(null)}}>Close rows</button>
    </div>
   </div>

   {reviewNotice?.id===active.document.id&&<p role="status" className="mapping-note">{reviewNotice.text}</p>}
   <div className="workbench-grid">
    <div className="workbench-left">
     {workbenchTab==="pdf"&&isPdf?<OriginalPreview key={active.document.id} document={active.document} onClose={()=>setWorkbenchTab("raw")}/>:<>
      <p className="muted">Raw extracted evidence. Review the original and confirm financial mappings before approving individual ledger entries.</p>
      {suggested&&<SuggestionNote title={"Suggested header: "+formatLocator(suggested.row.locator)}>Verify the highlighted source row in the mapping form.</SuggestionNote>}
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Raw statement records"><table><thead><tr><th scope="col">Source</th><th scope="col">Extracted cells</th><th scope="col">Extraction issues</th></tr></thead><tbody>
       {active.rows.map(row=><tr key={row.id} data-header-row={suggestedId===row.id}><td>{formatLocator(row.locator)}{suggestedId===row.id&&<span className="suggested-header-label">Suggested header</span>}</td><td className="cell-list">{row.cells.map((cell,i)=><span key={i}>{cell||"—"}</span>)}</td><td>{row.issues.length?row.issues.join("; "):"—"}</td></tr>)}
      </tbody></table></div>
      {active.rows.length===0&&<p className="muted">No staged source records.</p>}
      <div className="document-actions"><button className="secondary" disabled={previewBusy||previewOffset===0} onClick={()=>void show(active.document,Math.max(0,previewOffset-50),true)}>Previous rows</button><span role="status">{active.rows.length?"Rows "+(previewOffset+1)+"–"+(previewOffset+active.rows.length):"No rows"}</span><button className="secondary" disabled={previewBusy||active.next===null} onClick={()=>{if(active.next!==null)void show(active.document,active.next,true)}}>Next rows</button></div>
      {!suggested&&previewOffset===0&&<p className="mapping-note">No recognized statement header. This may be a non-statement document. Confirm the actual date, description and amount columns before mapping; do not approve unrelated values.</p>}
     </>}
    </div>

    <div className="workbench-right">
     {["needs_mapping","processing","preview_ready","partially_committed","committed"].includes(active.document.status)&&<NormalizationScreen key={active.document.id+":"+active.document.revision} source={mappingSource?.document.id===active.document.id&&mappingSource.document.revision===active.document.revision?mappingSource:active} onChange={async notice=>{if(notice)setReviewNotice({id:active.document.id,text:notice});await refresh();await show(active.document);setLedgerRefresh(n=>n+1);onUpdate()}}/>}
    </div>
   </div>
  </section>}

  {view==="documents"&&<LedgerList refreshKey={ledgerRefresh}/>}
 </section>
 {view==="rules"&&<ClassificationScreen refreshKey={ledgerRefresh} onChange={()=>{setLedgerRefresh(n=>n+1);onUpdate()}}/>}
 {view==="reconciliation"&&<ReconciliationScreen refreshKey={ledgerRefresh} onChange={async()=>{setActive(null);setMappingSource(null);setLedgerRefresh(n=>n+1);onUpdate()}}/>}</>;
}
