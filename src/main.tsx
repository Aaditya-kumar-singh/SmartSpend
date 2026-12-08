import React,{useEffect,useLayoutEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import "./styles.css";
import "./design.css";
import "./themes.css";
import "./interaction.css";
import "./workspace-interactions.css";
import "./pointer-effects.css";
import "./ambient-background.css";
import {usePointerEffects} from "./pointer-effects";
import {QuickNavigation} from "./quick-navigation";
import {WorkspaceGooeyNav} from "./workspace-gooey-nav";
import {WorkspaceDock} from "./workspace-dock";
import {WorkspaceGuide,LoadingState} from "./workspace-guide";
import {WorkspaceHamburger} from "./workspace-hamburger";
import {getPreferences,initializePreferences,usePreferences} from "./preferences";
import {SettingsScreen} from "./settings-screen";
import {resetWorkspaceFilter} from "./workspace-state";
import {ImportScreen} from "./import-screen";
import {ReportScreen} from "./report-screen";
import {AccountsScreen} from "./account-management";
import {ReviewScreen} from "./review-screen";
import {AuthGate} from "./auth-screen";
import {apiFetch} from "./auth-client";
import {ProfileScreen,ProfileShortcut} from "./profile-screen";
import "./profile.css";
import "./typography.css";
import "./suggestions.css";
import {pageTitle,SETTINGS_ICON_PATH,BRAND_MARK_URL} from "./brand";
const pages=[
 ["overview","Overview","M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z","Your financial activity, based on approved statements."],
 ["transactions","Transactions","M4 7h16 M4 12h16 M4 17h16","Search and inspect your canonical ledger."],
 ["documents","Documents","M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6","Import statements, confirm mappings and approve evidence."],
 ["review","Review","M4 4h16v16H4z M7 12l3 3 7-7","Review source documents and unresolved rows."],
 ["reconciliation","Reconciliation","M3 7h16l-4-4 M21 17H5l4 4 M19 7l-4 4 M5 17l4-4","Link transfers, repayments, duplicates and refunds."],
 ["analytics","Analytics","M4 20V10 M10 20V4 M16 20v-7 M22 20H2","Explore spending by month, category, account and merchant."],
 ["accounts","Accounts","M3 7h18v13H3z M3 7l9-4 9 4 M7 11v5 M12 11v5 M17 11v5","Manage statement accounts and currency scope."],
 ["rules","Rules & categories","M4 7h16 M4 17h16 M8 4v6 M16 14v6","Review suggestions and manage reusable classifications."],
 ["settings","Settings",SETTINGS_ICON_PATH,"Workspace configuration and privacy."],
 ["profile","Profile","M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-2a8 8 0 0 1 16 0v2","Manage your personal account, sign-in methods and security."]
] as const;
type View=typeof pages[number][0];
function route():View{const hash=location.hash.slice(1);return pages.some(p=>p[0]===hash)?hash as View:getPreferences().landing}
function Icon({d}:{d:string}){return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={d}/></svg>}
function App(){
 // AuthGate remounts App on identity change; never carry financial filters across sessions.
 useLayoutEffect(()=>()=>resetWorkspaceFilter(),[]);
 const [view,setView]=useState<View>(route),[status,setStatus]=useState<"checking"|"ready"|"unavailable">("checking"),[menu,setMenu]=useState(false),[refresh,setRefresh]=useState(0),[sessionMode,setSessionMode]=useState<"local"|"access"|"demo"|"supabase"|null>(null),[healthError,setHealthError]=useState(""),[healthAttempt,setHealthAttempt]=useState(0);
 const current=pages.find(p=>p[0]===view)!;
 const navigation=usePreferences().navigation,dock=navigation==="full",hamburger=navigation==="hamburger";
 const groups=([{label:"Workspace",ids:["overview","transactions","analytics","accounts"]},{label:"Statements",ids:["documents","review","reconciliation"]},{label:"Manage",ids:["rules","settings","profile"]}] as const);
 const navLinks=(onSelect?:()=>void)=>groups.map(group=><div className="nav-group" key={group.label}><div className="nav-label">{group.label}</div>{group.ids.map(id=>{const [,label,d]=pages.find(p=>p[0]===id)!;return <a key={id} href={"#"+id} aria-label={label} title={label} aria-current={view===id?"page":undefined} onClick={onSelect}><Icon d={d}/><span>{label}</span></a>})}</div>);
 useEffect(()=>{const onHash=()=>{setView(route());setMenu(false);window.scrollTo(0,0)};window.addEventListener("hashchange",onHash);return()=>window.removeEventListener("hashchange",onHash)},[]);
 useEffect(()=>{const a=new AbortController();setStatus("checking");setHealthError("");setSessionMode(null);
  apiFetch("/api/v1/health/ready",{signal:a.signal,cache:"no-store",credentials:"same-origin"}).then(async r=>{
   const data=await r.json().catch(()=>null) as {status?:string;mode?:string;code?:string}|null;
   if(a.signal.aborted)return;
   if(!r.ok||data?.status!=="ready"){
    const codes=["AUTH_REQUIRED","AUTH_PROVIDER_UNAVAILABLE","REMOTE_DISABLED","WORKSPACE_UNAVAILABLE","WORKSPACE_CAPACITY_REACHED","MIGRATIONS_REQUIRED","WORKSPACE_REQUIRED","DATABASE_UNAVAILABLE","INTERNAL_ERROR"];
    setHealthError(data?.code&&codes.includes(data.code)?data.code:"HTTP_"+r.status);
    setStatus("unavailable");return;
   }
   setSessionMode(data.mode==="supabase"?"supabase":data.mode==="access"?"access":data.mode==="demo"?"demo":"local");setStatus("ready");
  }).catch(()=>{if(!a.signal.aborted){setHealthError("CONNECTION_FAILED");setStatus("unavailable")}});
  return()=>a.abort()
 },[healthAttempt]);
 useEffect(()=>{document.title=pageTitle(current[1])},[current]);
 return <div className={"app-shell"+(dock?" dock-mode":hamburger?" hamburger-mode":"")}><a className="skip-link" href="#main-content" onClick={e=>{e.preventDefault();document.getElementById("main-content")?.focus()}}>Skip to content</a>
{dock?<WorkspaceDock view={view} items={["overview","transactions","analytics","accounts","documents","review","reconciliation","rules","settings","profile"].map(id=>{const [key,label,icon]=pages.find(p=>p[0]===id)!;return {id:key,label,icon}})}/>:hamburger?null:<> <aside id="workspace-navigation" className={"sidebar"+(menu?" open":"")}><div className="brand"><img className="brand-mark" src={BRAND_MARK_URL} alt="" width="36" height="36"/><span>SmartSpend<small>Financial workspace</small></span></div>
 <WorkspaceGooeyNav view={view}>{navLinks(()=>{setMenu(false);document.getElementById("main-content")?.focus({preventScroll:true})})}</WorkspaceGooeyNav>
 <div className="sidebar-footer"><span className={"dot "+status}/><span>{sessionMode==="demo"?"Public demo":(sessionMode==="access"||sessionMode==="supabase")?"Private workspace":sessionMode==="local"?"Local workspace":"Workspace not connected"}</span></div></aside></>}
 <div className="app-body"><header className="topbar"><div className="topbar-left">{dock?<a href="#overview" className="dock-brand" aria-label="SmartSpend home"><img className="brand-mark" src={BRAND_MARK_URL} alt="" width="36" height="36"/><span className="dock-brand-name">SmartSpend</span></a>:hamburger?<WorkspaceHamburger view={view}>{navLinks()}</WorkspaceHamburger>:<button type="button" className="menu-toggle secondary" aria-expanded={menu} aria-controls="workspace-navigation" aria-label="Toggle navigation" onClick={()=>{if(!menu)window.scrollTo(0,0);setMenu(v=>!v)}}><Icon d="M4 6h16 M4 12h16 M4 18h16"/></button>}<span className="breadcrumb">Workspace <span>/</span> <strong>{current[1]}</strong></span></div><div className="topbar-right"><QuickNavigation pages={pages.map(([id,label,,description])=>({id,label,description}))}/><span className="connection"><span className={"dot "+status}/>{status==="ready"?(sessionMode==="demo"?"Demo workspace ready":(sessionMode==="access"||sessionMode==="supabase")?"Authenticated workspace ready":"Local API and database ready"):status==="checking"?"Connecting…":healthError==="AUTH_REQUIRED"?"Sign-in required":"Workspace unavailable"}</span>{status==="ready"&&<a href="#documents" className="primary"><Icon d="M12 16V3 M7 8l5-5 5 5 M4 16v5h16v-5"/>Import</a>}<ProfileShortcut sessionMode={sessionMode}/></div></header>
 <main id="main-content" tabIndex={-1} className="app-main"><div className="page-heading" key={view}><h1>{current[1]}</h1><p>{current[3]}</p></div>
 {status==="checking"&&<LoadingState label="Connecting to your workspace…" detail="Verifying access and database availability." blocks={3}/>}
 {status==="ready"&&<WorkspaceGuide key={"guide:"+view} view={view}/>}
 {status==="unavailable"&&<div className="panel" role="alert"><h2>Workspace unavailable</h2><p>{healthError==="AUTH_REQUIRED"?"The backend could not validate this sign-in. Sign in again using your authorized account.":healthError==="REMOTE_DISABLED"?"Remote access is not configured for this hostname.":healthError==="AUTH_PROVIDER_UNAVAILABLE"?"Sign-in verification is temporarily unavailable. Retry connection without signing out.":healthError==="WORKSPACE_CAPACITY_REACHED"?"All available pilot workspaces are in use. Your sign-in succeeded; contact the administrator to enable another workspace.":healthError==="WORKSPACE_UNAVAILABLE"?"Your sign-in succeeded, but the workspace could not be initialized. Retry connection.":healthError==="MIGRATIONS_REQUIRED"?"Database migrations are incomplete.":healthError==="DATABASE_UNAVAILABLE"?"The API could not query the database.":healthError==="CONNECTION_FAILED"?"Could not reach the readiness endpoint. Check your connection or Access session.":"The readiness check did not succeed."}</p><p className="muted">Diagnostic code: {healthError}</p><div className="document-actions"><button className="secondary" onClick={()=>setHealthAttempt(n=>n+1)}>Retry connection</button>{healthError==="AUTH_REQUIRED"&&<a className="secondary" href="/cdn-cgi/access/logout">Sign in again</a>}</div></div>}
 {sessionMode==="demo"&&<div className="demo-notice" role="note"><Icon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 11v5 M12 7v.5"/><div><strong>Public shared demo — synthetic data only.</strong><p>Anyone with this URL can view, upload, modify and export this workspace. Do not upload personal statements or sensitive information.</p></div></div>}
 {status==="ready"&&<>{["overview","analytics","transactions"].includes(view)&&<ReportScreen view={view as "overview"|"analytics"|"transactions"} refreshKey={refresh} sessionMode={sessionMode}/>}{view==="accounts"&&<AccountsScreen refreshKey={refresh} onChanged={()=>setRefresh(n=>n+1)} sessionMode={sessionMode}/>}<ImportScreen view={view} onUpdate={()=>setRefresh(n=>n+1)}/>{view==="review"&&<ReviewScreen refreshKey={refresh} onChange={()=>setRefresh(n=>n+1)}/>}{view==="settings"&&<SettingsScreen sessionMode={sessionMode}/>}</>}{view==="profile"&&status!=="checking"&&<ProfileScreen sessionMode={sessionMode??null}/>}
 </main></div></div>;
}
function PointerEffects(){usePointerEffects();return null}
initializePreferences();
const root=document.getElementById("root");if(!root)throw Error("Missing root");createRoot(root).render(<React.StrictMode><PointerEffects/><AuthGate><App/></AuthGate></React.StrictMode>);
