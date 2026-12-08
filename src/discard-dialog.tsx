import {useEffect,useRef} from "react";
import type {DocumentInfo} from "./import-client";
import "./discard-dialog.css";
export function DiscardDialog({document:doc,busy,error,onCancel,onConfirm}:{document:DocumentInfo;busy:boolean;error:string;onCancel:()=>void;onConfirm:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),cancelButton=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  const el=dialog.current,previous=document.activeElement as HTMLElement|null;
  if(el&&!el.open){el.showModal();cancelButton.current?.focus()}
  return()=>{if(el?.open)el.close();if(previous?.isConnected&&!previous.matches(":disabled"))previous.focus();else document.querySelector<HTMLElement>("[data-discard-focus]")?.focus()};
 },[]);
 return <dialog ref={dialog} className="quick-dialog discard-dialog" aria-labelledby="discard-title" aria-describedby="discard-description" aria-busy={busy} onCancel={e=>{e.preventDefault();if(!busy)onCancel()}}>
  <div className="discard-heading"><span className="discard-symbol" aria-hidden="true"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg></span><h2 id="discard-title">Discard this statement?</h2></div>
  <p className="discard-filename">{doc.filename}</p>
  <p id="discard-description">This permanently removes the uploaded file and its uncommitted extracted records from SmartSpend. This action cannot be undone.</p>
  <p className="muted">Documents with approved transactions or protected reconciliation history cannot be discarded.</p>
  {error&&<p className="error" role="alert">{error}</p>}
  {busy&&<p role="status" className="discard-progress"><span className="loading-spinner" aria-hidden="true"/> Discarding statement…</p>}
  <div className="discard-actions"><button ref={cancelButton} type="button" className="secondary" disabled={busy} onClick={onCancel}>{error?"Close":"Cancel"}</button><button type="button" className="primary discard-confirm" disabled={busy||!!error} onClick={onConfirm}>{busy?"Discarding…":"Discard statement"}</button></div>
 </dialog>;
}
