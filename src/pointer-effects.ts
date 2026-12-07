import {useEffect} from "react";

// One delegated pointer listener, one pending frame, no React render per move.
const controls=".primary,.secondary,.text-action,.sidebar nav a,.theme-option,.settings-option,.chart-select,.filter-chip,.quick-result,summary,.auth-form input,.app-main input:not([type=checkbox]):not([type=radio]):not([type=file]),.app-main select,.app-main textarea";
const surfaces=".metric,.panel,.filter-bar,.document-row,.tracker-table tr,.auth-field,.quick-dialog";
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
function position(el:HTMLElement,x:number,y:number){
 const r=el.getBoundingClientRect();
 return [clamp((x-r.left)/Math.max(1,r.width)),clamp((y-r.top)/Math.max(1,r.height))] as const;
}
export function usePointerEffects(){
 useEffect(()=>{
  const fine=matchMedia("(hover:hover) and (pointer:fine)"),reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const root=document.documentElement;
  let frame:number|null=null,point:{x:number;y:number}|null=null,active=new Set<HTMLElement>(),scene:HTMLElement|null=null,art:HTMLElement|null=null,side:HTMLElement|null=null,ambient:HTMLElement|null=null;
  const enabled=()=>fine.matches&&!reduce.matches&&root.dataset.motion!=="reduce"&&!document.hidden;
  function clearSurface(el:HTMLElement){delete el.dataset.pointerActive;el.style.removeProperty("--cursor-x");el.style.removeProperty("--cursor-y");el.style.removeProperty("--cursor-dx");el.style.removeProperty("--cursor-dy")}
  function clearArt(){
   for(const el of [scene,art,side])if(el){for(const key of ["--rx","--ry","--px","--py","--shift-x","--shift-y","--scene-x","--scene-y"])el.style.removeProperty(key);delete el.dataset.pointerActive}
   scene=null;art=null;side=null;
  }
  function clearAmbient(){if(ambient){ambient.style.removeProperty("--ambient-x");ambient.style.removeProperty("--ambient-y");ambient=null}}
  function clear(){if(frame!==null)cancelAnimationFrame(frame);frame=null;point=null;active.forEach(clearSurface);active.clear();clearArt();clearAmbient()}
  function paint(){
   frame=null;if(!point||!enabled()){clear();return}
   const {x,y}=point,hit=document.elementFromPoint(x,y);
   const next=new Set<HTMLElement>();
   for(const selector of [controls,surfaces]){
    const el=hit?.closest<HTMLElement>(selector);
    if(el&&!el.matches(":disabled,[aria-disabled=true]"))next.add(el);
   }
   active.forEach(el=>{if(!next.has(el))clearSurface(el)});
   for(const el of next){
    const [u,v]=position(el,x,y);el.dataset.pointerActive="true";
    el.style.setProperty("--cursor-x",(u*100).toFixed(1)+"%");el.style.setProperty("--cursor-y",(v*100).toFixed(1)+"%");
    el.style.setProperty("--cursor-dx",((u-.5)*5).toFixed(1)+"px");el.style.setProperty("--cursor-dy",((v-.5)*3).toFixed(1)+"px");
   }
   active=next;
   const body=hit?.closest<HTMLElement>(".app-body")??null;
   if(body!==ambient){clearAmbient();ambient=body}
   if(ambient){const r=ambient.getBoundingClientRect();ambient.style.setProperty("--ambient-x",(clamp((x-r.left)/Math.max(1,r.width))*100).toFixed(1)+"%");ambient.style.setProperty("--ambient-y",(clamp(y/Math.max(1,window.innerHeight))*100).toFixed(1)+"%")}
   const login=hit?.closest<HTMLElement>(".auth-layout");
   const nextScene=login?.querySelector<HTMLElement>(".auth-art-scene")??null;
   if(scene!==nextScene)clearArt();
   if(nextScene&&login){
    scene=nextScene;art=login.querySelector<HTMLElement>(".auth-art");side=login.querySelector<HTMLElement>(".auth-side");
    const [u,v]=position(scene,x,y),[a,b]=position(login,x,y);
    // On the form side, art still follows the cursor, with a gentler range.
    const inside=scene.contains(hit);
    const dx=inside?u-.5:(a-.5)*.65,dy=inside?v-.5:(b-.5)*.65;
    scene.style.setProperty("--rx",(-dy*24).toFixed(2)+"deg");scene.style.setProperty("--ry",(dx*28).toFixed(2)+"deg");
    scene.style.setProperty("--px",u*100+"%");scene.style.setProperty("--py",v*100+"%");
    scene.style.setProperty("--shift-x",(dx*32).toFixed(2)+"px");scene.style.setProperty("--shift-y",(dy*26).toFixed(2)+"px");
    scene.dataset.pointerActive="true";
    for(const el of [art,side])if(el){const [sx,sy]=position(el,x,y);el.style.setProperty("--scene-x",sx*100+"%");el.style.setProperty("--scene-y",sy*100+"%");el.dataset.pointerActive="true"}
   }
  }
  function move(e:PointerEvent){if(e.pointerType!=="mouse"||!enabled()){clear();return}point={x:e.clientX,y:e.clientY};if(frame===null)frame=requestAnimationFrame(paint)}
  function leave(e:PointerEvent){if(e.relatedTarget===null)clear()}
  function preference(){if(!enabled())clear()}
  function reflow(){if(point&&enabled()&&frame===null)frame=requestAnimationFrame(paint)}
  const observer=new MutationObserver(preference);observer.observe(root,{attributes:true,attributeFilter:["data-motion"]});
  document.addEventListener("pointermove",move,{passive:true});document.addEventListener("pointerout",leave,{passive:true});document.addEventListener("pointercancel",clear,{passive:true});
  window.addEventListener("blur",clear);window.addEventListener("scroll",reflow,{passive:true,capture:true});window.addEventListener("resize",reflow,{passive:true});window.addEventListener("hashchange",clear);document.addEventListener("visibilitychange",preference);
  fine.addEventListener("change",preference);reduce.addEventListener("change",preference);
  return()=>{clear();observer.disconnect();document.removeEventListener("pointermove",move);document.removeEventListener("pointerout",leave);document.removeEventListener("pointercancel",clear);window.removeEventListener("blur",clear);window.removeEventListener("scroll",reflow,true);window.removeEventListener("resize",reflow);window.removeEventListener("hashchange",clear);document.removeEventListener("visibilitychange",preference);fine.removeEventListener("change",preference);reduce.removeEventListener("change",preference)}
 },[]);
}
