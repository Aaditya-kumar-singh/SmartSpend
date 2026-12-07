import {useRef,type PointerEvent} from "react";
import "./workspace-dock.css";

type DockItem={id:string;label:string;icon:string};
export function WorkspaceDock({items,view}:{items:readonly DockItem[];view:string}){
 const nav=useRef<HTMLElement>(null);
 function reset(){nav.current?.querySelectorAll<HTMLElement>(".dock-link").forEach(a=>a.style.removeProperty("--dock-scale"))}
 function magnify(e:PointerEvent<HTMLElement>){
  if(e.pointerType!=="mouse"||!matchMedia("(hover:hover) and (pointer:fine) and (min-width:601px)").matches||matchMedia("(prefers-reduced-motion:reduce)").matches||document.documentElement.dataset.motion==="reduce"){reset();return}
  nav.current?.querySelectorAll<HTMLElement>(".dock-link").forEach(a=>{
   const box=a.getBoundingClientRect(),distance=e.clientX-box.left-box.width/2;
   a.style.setProperty("--dock-scale",String(1+.48*Math.exp(-(distance*distance)/(2*44*44))));
  });
 }
 return <div id="workspace-navigation" className="workspace-dock"><nav ref={nav} className="dock-track" aria-label="Main navigation" onPointerMove={magnify} onPointerLeave={reset} onPointerCancel={reset}>
  {items.map(({id,label,icon})=><a key={id} href={"#"+id} aria-label={label} aria-current={view===id?"page":undefined} className={"dock-link"+(id==="documents"||id==="rules"?" dock-section-start":"")} onClick={()=>{reset();document.getElementById("main-content")?.focus({preventScroll:true})}}>
   <span className="dock-tile" aria-hidden="true"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={icon}/></svg></span>
   <span className="dock-tooltip" aria-hidden="true">{label}</span>
  </a>)}
 </nav></div>
}
