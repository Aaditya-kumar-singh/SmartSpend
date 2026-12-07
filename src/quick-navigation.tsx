import {useEffect,useRef,useState} from "react";
type Destination={id:string;label:string;description:string};
export function QuickNavigation({pages}:{pages:readonly Destination[]}){
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),search=useRef<HTMLInputElement>(null);
 const [query,setQuery]=useState(""),[active,setActive]=useState(0);
 const matches=pages.filter(p=>(p.label+" "+p.description).toLowerCase().includes(query.trim().toLowerCase()));
 function open(){if(!dialog.current||dialog.current.open)return;setQuery("");setActive(0);dialog.current.showModal();search.current?.focus()}
 function close(){dialog.current?.close()}
 function choose(id:string){location.hash=id;close();requestAnimationFrame(()=>document.getElementById("main-content")?.focus({preventScroll:true}))}
 useEffect(()=>{const onKey=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"&&!e.repeat&&!document.querySelector("dialog[open]")){e.preventDefault();open()}};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey)},[]);
 return <><button ref={trigger} type="button" className="secondary quick-trigger" aria-label="Quick navigation" onClick={open}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><span>Go to</span><kbd>Ctrl K</kbd></button>
 <dialog ref={dialog} className="quick-dialog" aria-labelledby="quick-title" onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close()}}} onClose={()=>trigger.current?.focus()} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}}}>
 <div className="quick-heading"><h2 id="quick-title">Quick navigation</h2><button type="button" className="text-action" onClick={close}>Close</button></div>
 <input ref={search} aria-label="Find a page" type="search" placeholder="Find a page…" value={query} onChange={e=>{setQuery(e.target.value);setActive(0)}} onKeyDown={e=>{if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();setActive(i=>Math.max(0,Math.min(matches.length-1,i+(e.key==="ArrowDown"?1:-1))))}else if(e.key==="Enter"&&matches[active]){e.preventDefault();choose(matches[active].id)}}}/>
 <div className="quick-results">{matches.map((p,i)=><button className="quick-result" type="button" data-active={i===active} key={p.id} onFocus={()=>setActive(i)} onClick={()=>choose(p.id)}><span><strong>{p.label}</strong><small>{p.description}</small></span><span aria-hidden="true">↗</span></button>)}{!matches.length&&<p className="muted">No matching pages.</p>}</div><p className="quick-hint muted">Arrow keys to select · Enter to open · Esc to close</p>
 </dialog></>
}
