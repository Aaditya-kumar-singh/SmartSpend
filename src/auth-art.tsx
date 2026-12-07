// Decorative, locally rendered illustration. No network requests or financial figures.
import {useRef,useEffect,type PointerEvent} from "react";
export function AuthArt(){
 const frame=useRef<number|null>(null);
 useEffect(()=>()=>{if(frame.current!==null)cancelAnimationFrame(frame.current)},[]);
 function reset(e:PointerEvent<HTMLDivElement>){
  if(frame.current!==null){cancelAnimationFrame(frame.current);frame.current=null}
  const el=e.currentTarget;el.style.removeProperty("--rx");el.style.removeProperty("--ry");el.style.removeProperty("--px");el.style.removeProperty("--py");
 }
 function move(e:PointerEvent<HTMLDivElement>){
  if(e.pointerType!=="mouse"||!matchMedia("(hover:hover) and (pointer:fine)").matches||matchMedia("(prefers-reduced-motion: reduce)").matches||document.documentElement.dataset.motion==="reduce")return;
  const el=e.currentTarget,rect=el.getBoundingClientRect(),x=Math.max(0,Math.min(1,(e.clientX-rect.left)/Math.max(1,rect.width))),y=Math.max(0,Math.min(1,(e.clientY-rect.top)/Math.max(1,rect.height)));
  if(frame.current!==null)cancelAnimationFrame(frame.current);
  frame.current=requestAnimationFrame(()=>{frame.current=null;el.style.setProperty("--rx",((.5-y)*16).toFixed(2)+"deg");el.style.setProperty("--ry",((x-.5)*18).toFixed(2)+"deg");el.style.setProperty("--px",x*100+"%");el.style.setProperty("--py",y*100+"%")});
 }
 return <aside className="auth-art" aria-hidden="true">
  <div className="auth-art-top"><span className="art-index">SMARTSPEND / PERSONAL FINANCE</span><span className="art-index">LEDGER / INSIGHTS</span></div>
  <div className="auth-art-scene" onPointerMove={move} onPointerLeave={reset} onPointerCancel={reset}><div className="auth-depth"><div className="auth-orbit"><i/></div>
   <svg viewBox="0 0 680 600" fill="none" xmlns="http://www.w3.org/2000/svg" className="auth-illustration">
    <defs>
     <linearGradient id="ledger-face" x1="112" y1="133" x2="559" y2="439" gradientUnits="userSpaceOnUse"><stop stopColor="#E6EDDA"/><stop offset="1" stopColor="#AABEA9"/></linearGradient>
     <linearGradient id="ledger-side" x1="300" y1="360" x2="475" y2="506" gradientUnits="userSpaceOnUse"><stop stopColor="#8AA38C"/><stop offset="1" stopColor="#486D5A"/></linearGradient>
     <linearGradient id="bar-face" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#BDE2A7"/><stop offset="1" stopColor="#6DAD8A"/></linearGradient>
     <linearGradient id="coin-face" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#E7D9A2"/><stop offset="1" stopColor="#BCA569"/></linearGradient>
     <pattern id="art-grid" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M34 0H0V34" stroke="#ADC8B2" strokeOpacity=".10"/></pattern>
     <filter id="art-shadow" x="-30%" y="-50%" width="160%" height="200%"><feGaussianBlur stdDeviation="20"/></filter>
    </defs>
    <rect x="25" y="30" width="630" height="535" fill="url(#art-grid)" mask="url(#grid-mask)"/>
    <defs><mask id="grid-mask"><ellipse cx="340" cy="300" rx="315" ry="263" fill="white"/></mask></defs>
    <ellipse cx="353" cy="479" rx="240" ry="53" fill="#061B16" opacity=".65" filter="url(#art-shadow)"/>
    <g stroke="#9DB9A4" strokeOpacity=".23"><path d="M41 421 277 557 640 347M41 370 277 506 640 296M105 334 342 470 640 297"/><path d="M128 470 491 260M197 509 560 299M266 549 629 339"/></g>
    {/* Stacked ledger, built as isometric planes */}
    <path d="M103 340 354 485 584 352V382L354 515 103 370Z" fill="#243F35"/>
    <path d="M103 340 333 207 584 352 354 485Z" fill="#476C59" stroke="#8CA791" strokeWidth="1.2"/>
    <path d="M122 295 354 429 565 307V335L354 457 122 323Z" fill="#739581"/>
    <path d="M354 429 565 307V335L354 457Z" fill="url(#ledger-side)"/>
    <path d="M122 295 333 173 565 307 354 429Z" fill="url(#ledger-face)" stroke="#E0E9D7" strokeWidth="1.2"/>
    <g transform="matrix(.866 .5 -.866 .5 333 173)">
     <rect x="20" y="18" width="228" height="212" rx="8" fill="#F2F5E9" fillOpacity=".58"/>
     <rect x="36" y="34" width="73" height="9" rx="3" fill="#315846"/>
     <rect x="36" y="50" width="117" height="5" rx="2.5" fill="#789881"/>
     <path d="M36 74H232M36 112H232M36 150H232M36 188H232" stroke="#9EB5A1" strokeWidth="1"/>
     {[86,124,162,200].map((y,i)=><g key={y}><rect x="36" y={y} width={i%2?67:94} height="6" rx="3" fill="#668773"/><rect x="183" y={y} width="49" height="6" rx="3" fill="#315846"/></g>)}
     <rect x="183" y="34" width="49" height="20" rx="4" fill="#C4D7B5"/>
    </g>
    {/* Physical chart: each column has front, side and top surfaces */}
    {([[251,273,56],[304,303,95],[357,334,137],[410,364,183]] as const).map(([x,y,h],i)=><g key={i}>
      <path d={`M${x} ${y}l31 18 32-18v-${h}l-32 18-31-18Z`} fill="#75A991"/>
      <path d={`M${x+31} ${y+18}l32-18v-${h}l-32 18Z`} fill="#437962"/>
      <path d={`M${x} ${y}v-${h}l31 18v${h}Z`} fill="url(#bar-face)"/>
      <path d={`M${x} ${y-h}l32-18 31 18-32 18Z`} fill="#D8EDBF" stroke="#E8F2D8" strokeWidth=".7"/>
    </g>)}
    {/* Offset coin stack */}
    {[0,1,2].map(i=><g key={i} transform={`translate(0 ${-i*11})`}><path d="M460 395v12c0 16 27 29 60 29s60-13 60-29v-12Z" fill="#AA9255"/><ellipse cx="520" cy="395" rx="60" ry="29" fill="url(#coin-face)" stroke="#F1E4B7"/><ellipse cx="520" cy="395" rx="44" ry="20" stroke="#A99054" strokeWidth="1.4"/></g>)}
    <path d="M507 372h25m-13-9v18" stroke="#806B38" strokeWidth="3" strokeLinecap="round"/>
    <path d="M91 202h56m-28-28v56M580 121h38m-19-19v38" stroke="#96B49D" strokeOpacity=".45"/>
   </svg>
   <div className="auth-layer-card"><svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="5" y="3" width="18" height="22" rx="3"/><path d="M9 9h10M9 14h10M9 19h6"/></svg><div><span>Statements</span><small>Source evidence</small></div></div>
   <div className="auth-layer-card"><svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 23h20M7 19v-6M14 19V8M21 19V4"/><circle cx="7" cy="9" r="1"/></svg><div><span>Spending insights</span><small>Understand every total</small></div></div>
  </div></div>
  <div className="auth-art-caption"><div className="art-rule"/><h2>Make sense of<br/>your money.</h2><p>Statements, spending and the details behind every total.</p></div>
 </aside>
}
