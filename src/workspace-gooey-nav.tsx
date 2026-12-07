import {useId,useLayoutEffect,useRef,type ReactNode} from "react";
import {usePreferences} from "./preferences";

type Box={x:number;y:number;w:number;h:number;id:string};
const PARTICLES=15;
const same=(a:Box|null,b:Box)=>a?.id===b.id&&a.x===b.x&&a.y===b.y&&a.w===b.w&&a.h===b.h;

// Sidebar adaptation of the GooeyNav interaction: one decorative SVG surface,
// real existing links, bounded transitions, no full-sidebar WebGL renderer.
export function WorkspaceGooeyNav({view,children}:{view:string;children:ReactNode}){
 const nav=useRef<HTMLElement>(null),pill=useRef<SVGRectElement>(null),layer=useRef<SVGSVGElement>(null);
 const last=useRef<Box|null>(null),jobs=useRef<Animation[]>([]);
 const filterId="sidebar-goo-"+useId().replace(/[^a-zA-Z0-9_-]/g,"");
 const prefs=usePreferences();
 const stop=()=>{for(const job of jobs.current)job.cancel();jobs.current=[];if(layer.current)delete layer.current.dataset.animating};
 useLayoutEffect(()=>{
  const el=nav.current,rect=pill.current,svg=layer.current;if(!el||!rect||!svg)return;
  const media=matchMedia("(prefers-reduced-motion: reduce)");
  const allowed=()=>!media.matches&&prefs.motion!=="reduce"&&typeof rect.animate==="function";
  const sync=(animate=false)=>{
   const selected=el.querySelector<HTMLAnchorElement>('a[aria-current="page"]');
   const bounds=el.getBoundingClientRect(),link=selected?.getBoundingClientRect();
   if(!selected||!link||!link.width||!link.height||!bounds.width||!allowed()){
    stop();delete el.dataset.gooeyReady;last.current=null;return;
   }
   const box={x:link.left-bounds.left,y:link.top-bounds.top,w:link.width,h:link.height,id:view};
   if(same(last.current,box)&&el.dataset.gooeyReady==="true")return;
   const previous=last.current;stop();last.current=box;
   rect.setAttribute("x",String(box.x));rect.setAttribute("y",String(box.y));
   rect.setAttribute("width",String(box.w));rect.setAttribute("height",String(box.h));
   el.dataset.gooeyReady="true";
   if(!animate||!previous||previous.id===box.id)return;
   svg.dataset.animating="true";
   const px=previous.x+previous.w/2,py=previous.y+previous.h/2,tx=box.x+box.w/2,ty=box.y+box.h/2;
   const nodes=svg.querySelectorAll<SVGCircleElement>(".sidebar-gooey-particle");
   nodes.forEach((node,i)=>{
    const phase=i/(PARTICLES-1),angle=phase*Math.PI*2;
    const startX=px+Math.cos(angle)*Math.min(previous.w*.29,28),startY=py+Math.sin(angle)*8;
    const endX=tx+Math.cos(angle)*Math.min(box.w*.29,28),endY=ty+Math.sin(angle)*7;
    const swing=Math.sin(angle)*Math.min(box.w*.3,32);
    const point=(x:number,y:number)=>"translate("+x+"px,"+y+"px)";
    node.setAttribute("r",String(4+(i%4)));
    jobs.current.push(node.animate([
     {transform:point(startX,startY),opacity:0,offset:0},
     {transform:point(startX,startY),opacity:.85,offset:.12},
     {transform:point((startX+endX)/2+swing,(startY+endY)/2),opacity:.82,offset:.5},
     {transform:point(endX,endY),opacity:.75,offset:.86},
     {transform:point(endX,endY),opacity:0,offset:1}
    ],{duration:450+(i%5)*28,delay:(i%3)*32,easing:"cubic-bezier(.22,.65,.28,1)",fill:"none"}));
   });
   const pulse=rect.animate([{transform:"scale(.97,.91)"},{transform:"scale(1.012,1.045)",offset:.68},{transform:"scale(1)"}],{duration:600,easing:"cubic-bezier(.22,.65,.28,1)"});
   jobs.current.push(pulse);
   const running=jobs.current;
   void Promise.allSettled(running.map(job=>job.finished)).then(()=>{if(jobs.current===running){jobs.current=[];delete svg.dataset.animating}});
  };
  sync(true);
  const resize=new ResizeObserver(()=>sync(false));resize.observe(el);el.querySelectorAll("a").forEach(a=>resize.observe(a));
  const change=()=>sync(false);media.addEventListener("change",change);
  return()=>{resize.disconnect();media.removeEventListener("change",change);stop()};
 },[view,prefs.motion,prefs.navigation,prefs.density]);
 return <nav ref={nav} className="sidebar-gooey" aria-label="Main navigation">
  <svg ref={layer} className="sidebar-gooey-layer" aria-hidden="true" focusable="false">
   <defs><filter id={filterId} x="-20%" y="-10%" width="140%" height="120%" colorInterpolationFilters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="3" result="blur"/><feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 17 -7" result="goo"/><feComposite in="SourceGraphic" in2="goo" operator="atop"/></filter></defs>
   <g className="sidebar-gooey-fluid" style={{filter:"url(#"+filterId+")"}}>
    {Array.from({length:PARTICLES},(_,i)=><circle key={i} className="sidebar-gooey-particle" cx="0" cy="0" r="5" opacity="0"/>)}
   </g>
   <rect ref={pill} className="sidebar-gooey-pill" rx="10"/>
  </svg>
  {children}
 </nav>
}
