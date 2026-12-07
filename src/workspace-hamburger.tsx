import {useEffect,useRef,useState,type ReactNode} from "react";
import "./workspace-hamburger.css";
import {BRAND_MARK_URL} from "./brand";

export function WorkspaceHamburger({children,view}:{children:ReactNode;view:string}){
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),closeButton=useRef<HTMLButtonElement>(null);
 const [open,setOpen]=useState(false);
 function show(){const d=dialog.current;if(!d||d.open)return;d.showModal();setOpen(true);closeButton.current?.focus()}
 function close(){dialog.current?.close()}
 useEffect(()=>{dialog.current?.close()},[view]);
 return <>
  <button ref={trigger} className="secondary hamburger-trigger" type="button" aria-label="Toggle navigation" aria-controls="workspace-navigation" aria-expanded={open} aria-haspopup="dialog" onClick={show}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
  <dialog id="workspace-navigation" ref={dialog} className="hamburger-drawer" aria-labelledby="hamburger-title" onClose={()=>{setOpen(false)}} onClick={e=>{if(e.target===e.currentTarget){const b=e.currentTarget.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()}}}>
   <div className="hamburger-heading"><div className="hamburger-brand"><img className="brand-mark" src={BRAND_MARK_URL} alt="" width="36" height="36"/><div><strong>SmartSpend</strong><h2 id="hamburger-title">Navigation</h2></div></div><button ref={closeButton} className="secondary hamburger-close" type="button" aria-label="Close navigation" onClick={close}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>
   <nav aria-label="Main navigation" onClick={e=>{if((e.target as Element).closest("a[href]")&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&e.button===0){close();document.getElementById("main-content")?.focus({preventScroll:true})}}}>{children}</nav>
  </dialog>
 </>
}
