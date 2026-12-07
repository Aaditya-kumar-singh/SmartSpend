import {useEffect,useState} from "react";
import GooeyNav,{type GooeyItem} from "./GooeyNav";
import {usePreferences,palettes} from "./preferences";

const items:GooeyItem[]=[{label:"Overview",href:"#overview"},{label:"Transactions",href:"#transactions"},{label:"Analytics",href:"#analytics"},{label:"Documents",href:"#documents"}];
// Keep the complete sidebar and the Ctrl+K launcher; this is a compact shortcut
// bar for the four main workflows, not a second application router.
export function WorkspaceGooeyNav({view}:{view:string}){
 const preferences=usePreferences();
 const [systemDark,setSystemDark]=useState(()=>matchMedia("(prefers-color-scheme: dark)").matches);
 const [systemReduce,setSystemReduce]=useState(()=>matchMedia("(prefers-reduced-motion: reduce)").matches);
 useEffect(()=>{
  const dark=matchMedia("(prefers-color-scheme: dark)"),reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const sync=()=>{setSystemDark(dark.matches);setSystemReduce(reduce.matches)};
  dark.addEventListener("change",sync);reduce.addEventListener("change",sync);sync();
  return()=>{dark.removeEventListener("change",sync);reduce.removeEventListener("change",sync)}
 },[]);
 const theme=preferences.mode==="system"?(systemDark?"dark":"light"):preferences.mode;
 const index=items.findIndex(item=>item.href==="#"+view);
 const palette=palettes.find(p=>p.id===preferences.palette)!;
 const reduced=systemReduce||preferences.motion==="reduce";
 // The registry component clamps activeIndex to zero; never falsely mark Overview
 // active on a route outside this shortcut list.
 return <div className="workspace-gooey" aria-label="Primary workflow shortcuts">
 {reduced||index<0?<nav className="workspace-gooey-static" aria-label="Workflow shortcuts">{items.map(item=><a key={item.href} href={item.href} aria-current={item.href==="#"+view?"page":undefined}>{item.label}</a>)}</nav>:
 <GooeyNav items={items} initialActiveIndex={0} activeIndex={index} theme={theme} color={palette[theme][2]} activeTextColor={theme==="dark"?"#121a16":"#ffffff"} size="md" frame={true} particleCount={15} spread={56} animationTime={600} timeVariance={300} gooeyness={0.5} wobble={0.5} hoverEffect={true} className="smartspend-gooey"/>}
 </div>
}
