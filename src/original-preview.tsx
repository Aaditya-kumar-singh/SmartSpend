import {useEffect,useRef,useState} from "react";
import {downloadOriginal,type DocumentInfo} from "./import-client";
import {loadBrowserModule,normalizeModuleError,ModuleUnavailableError,recoveryMessage} from "./module-recovery";
import type {PDFDocumentProxy,PDFDocumentLoadingTask,RenderTask} from "pdfjs-dist";

export function OriginalPreview({document:source,onClose}:{document:DocumentInfo;onClose:()=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),heading=useRef<HTMLHeadingElement>(null);
 const [pdf,setPdf]=useState<PDFDocumentProxy|null>(null),[page,setPage]=useState(1),[error,setError]=useState(""),[loading,setLoading]=useState(true),[attempt,setAttempt]=useState(0),[rendering,setRendering]=useState(false),[moduleUnavailable,setModuleUnavailable]=useState(false);
 const [zoom,setZoom]=useState(0),[pageInput,setPageInput]=useState("1");
 useEffect(()=>{setPageInput(String(page))},[page]);
 useEffect(()=>{heading.current?.focus();heading.current?.scrollIntoView({block:"start"})},[]);
 useEffect(()=>{
  const abort=new AbortController();let task:PDFDocumentLoadingTask|undefined;let timer:ReturnType<typeof setTimeout>|undefined;
  setPdf(null);setPage(1);setError("");setModuleUnavailable(false);setLoading(true);
  void (async()=>{
   try{
    const file=await downloadOriginal(source,abort.signal);
    if(abort.signal.aborted)return;
    const {getDocument,GlobalWorkerOptions}=await loadBrowserModule(()=>import("pdfjs-dist"));
    const {default:workerUrl}=await loadBrowserModule(()=>import("pdfjs-dist/build/pdf.worker.min.mjs?url"));
    GlobalWorkerOptions.workerSrc=workerUrl;
    const data=new Uint8Array(await file.arrayBuffer());
    if(abort.signal.aborted)return;
    task=getDocument({data,disableFontFace:true,useSystemFonts:false,enableXfa:false});
    timer=setTimeout(()=>{if(!abort.signal.aborted){setError("PDF preview timed out. Retry or download the original.");setLoading(false);abort.abort();void task?.destroy().catch(()=>{})}},30000);
    const loaded=await task.promise;
    if(abort.signal.aborted)return;
    if(loaded.numPages>300)throw Error("PDF page limit exceeded");
    setPdf(loaded);
   }catch(e){if(!abort.signal.aborted){const failure=normalizeModuleError(e);setModuleUnavailable(failure instanceof ModuleUnavailableError);setError(failure instanceof Error?failure.message:"Could not open PDF")}}
   finally{if(timer)clearTimeout(timer);if(!abort.signal.aborted)setLoading(false)}
  })();
  return()=>{abort.abort();if(timer)clearTimeout(timer);void task?.destroy().catch(()=>{})};
 },[source.id,source.sha256,attempt]);
 useEffect(()=>{
  if(!pdf||!canvas.current)return;
  const target=canvas.current;let cancelled=false,job:RenderTask|undefined;setRendering(true);setError("");
  void(async()=>{try{
   const p=await pdf.getPage(page);if(cancelled)return;
   const unit=p.getViewport({scale:1});const scale=Math.min(1.7,1400/unit.width,1800/unit.height,Math.sqrt(2000000/(unit.width*unit.height)));
   const viewport=p.getViewport({scale});target.width=Math.ceil(viewport.width);target.height=Math.ceil(viewport.height);
   const ctx=target.getContext("2d");if(!ctx)throw Error("Canvas unavailable");
   job=p.render({canvas:target,canvasContext:ctx,viewport});await job.promise;
  }catch(e){if(!cancelled)setError(e instanceof Error?e.message:"Page rendering failed")}finally{if(!cancelled)setRendering(false)}})();
  return()=>{cancelled=true;job?.cancel()};
 },[pdf,page]);
 return <section className="panel original-preview" aria-label="Original PDF preview">
  <div className="section-heading"><h2 ref={heading} tabIndex={-1}>Original PDF — {source.filename}</h2><button className="secondary" onClick={onClose}>Close original preview</button></div>
  {loading&&<p role="status">Verifying and opening original PDF…</p>}
  {error&&<div role="alert"><p className="error">{error}</p>{moduleUnavailable?<><p>{recoveryMessage}</p><button className="primary" onClick={()=>location.reload()}>Reload application</button></>:<button className="secondary" onClick={()=>setAttempt(n=>n+1)}>Retry original preview</button>}</div>}
  {pdf&&<><div className="document-actions"><button className="secondary" disabled={page<=1||rendering} onClick={()=>setPage(n=>n-1)}>Previous PDF page</button><span role="status">Page {page} of {pdf.numPages}{rendering?" · rendering…":""}</span><button className="secondary" disabled={page>=pdf.numPages||rendering} onClick={()=>setPage(n=>n+1)}>Next PDF page</button></div><div className="pdf-tools"><form className="pdf-tools" onSubmit={e=>{e.preventDefault();const n=Number(pageInput);if(Number.isInteger(n)&&n>=1&&n<=pdf.numPages&&!rendering)setPage(n)}}><label>Go to page <input type="number" min={1} max={pdf.numPages} step={1} required value={pageInput} onChange={e=>setPageInput(e.target.value)} disabled={rendering}/></label><button type="submit" className="secondary" disabled={rendering}>Go</button></form><label className="pdf-zoom-label">Zoom <select aria-label="Zoom" value={zoom} onChange={e=>setZoom(Number(e.target.value))}><option value={0}>Fit width</option>{[100,125,150,200].map(n=><option key={n} value={n}>{n}%</option>)}</select></label></div><div className="pdf-canvas-wrap" aria-busy={rendering} data-zoomed={zoom>0}><canvas ref={canvas} style={zoom?{width:zoom+"%"}:undefined} aria-label={"Original PDF page "+page}/></div></>}
 </section>;
}
