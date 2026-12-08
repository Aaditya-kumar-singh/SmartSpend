import {useEffect,useRef,useState,type FormEvent} from "react";
import {LoadingState} from "./workspace-guide";
import type {User} from "@supabase/auth-js";
import {getAuthClient} from "./auth-client";
import {authError} from "./auth-feedback";
import {SETTINGS_ICON_PATH} from "./brand";
import {displayName,initials,useProfileIdentity} from "./profile-context";

type Mode="local"|"access"|"demo"|"supabase"|null;
const providerLabel=(p:string)=>p==="google"?"Google":p==="email"?"Email":p==="github"?"GitHub":"External provider";
function dateLabel(value?:string){if(!value)return "Not available";const date=new Date(value);return Number.isFinite(date.valueOf())?new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(date):"Not available"}
async function signOutCurrentBrowser(identity:User){
 const client=getAuthClient();if(!client)throw Error("Sign-in required");
 const {data,error:sessionError}=await client.getSession();if(sessionError)throw sessionError;
 if(data.session?.user.id!==identity.id)throw Error("Identity mismatch");
 const {error}=await client.signOut({scope:"local"});if(error)throw error;
 location.replace(location.origin+"/");
}
const menuIcons={profile:"M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-2a8 8 0 0 1 16 0v2",settings:SETTINGS_ICON_PATH,logout:"M10 17l5-5-5-5 M15 12H3 M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"};
function MenuIcon({kind}:{kind:keyof typeof menuIcons}){return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={menuIcons[kind]}/></svg>}
export function ProfileShortcut({sessionMode}:{sessionMode:Mode}){
 const user=useProfileIdentity(),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const wrap=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),pinned=useRef(false),running=useRef(false),alive=useRef(false);
 const canSignOut=!!user&&!!getAuthClient()&&(sessionMode==="supabase"||sessionMode===null);
 const close=()=>{if(running.current)return;pinned.current=false;setOpen(false);setError("")};
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 useEffect(()=>{
  if(!open)return;
  const outside=(e:PointerEvent)=>{if(!wrap.current?.contains(e.target as Node))close()};
  const key=(e:KeyboardEvent)=>{if(e.key==="Escape"&&!running.current){e.preventDefault();close();trigger.current?.focus()}};
  const route=()=>close();
  document.addEventListener("pointerdown",outside);document.addEventListener("keydown",key);window.addEventListener("hashchange",route);
  return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",key);window.removeEventListener("hashchange",route)}
 },[open]);
 async function logout(){
  if(!user||!canSignOut||running.current)return;
  running.current=true;pinned.current=true;setBusy(true);setError("");
  // Keep focus on the stable trigger while the sign-out button is disabled.
  trigger.current?.focus();
  try{await signOutCurrentBrowser(user)}catch(e){if(alive.current){setOpen(true);setError(authError(e));trigger.current?.focus()}}finally{running.current=false;if(alive.current)setBusy(false)}
 }
 return <div ref={wrap} className="profile-menu" onPointerEnter={e=>{if(e.pointerType==="mouse"&&matchMedia("(hover:hover) and (pointer:fine)").matches)setOpen(true)}} onPointerLeave={e=>{if(e.pointerType==="mouse"&&!pinned.current&&!wrap.current?.contains(document.activeElement))close()}} onBlur={e=>{if(!wrap.current?.contains(e.relatedTarget as Node|null))close()}}>
  <button ref={trigger} className="profile-shortcut secondary" type="button" aria-label="Account menu" aria-expanded={open} aria-controls="profile-dropdown" onClick={()=>{if(pinned.current&&open)close();else{pinned.current=true;setOpen(true)}}} onKeyDown={e=>{if(e.key==="ArrowDown"){e.preventDefault();pinned.current=true;setOpen(true);requestAnimationFrame(()=>wrap.current?.querySelector<HTMLElement>(".profile-menu-item")?.focus())}}}><span className="profile-avatar" aria-hidden="true">{initials(user)}</span><svg className="profile-chevron" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
  <div id="profile-dropdown" className="profile-dropdown" hidden={!open}>
   <div className="profile-menu-identity"><span className="profile-avatar" aria-hidden="true">{initials(user)}</span><div><strong>{displayName(user)||"Your account"}</strong><small>{user?.email??(sessionMode==="demo"?"Public demo":sessionMode==="access"?"Managed account":"Local workspace")}</small></div></div>
   <a className="profile-menu-item" href="#profile" onClick={close}><MenuIcon kind="profile"/>My profile</a>
   <a className="profile-menu-item" href="#settings" onClick={close}><MenuIcon kind="settings"/>Settings</a>
   {canSignOut&&<button type="button" className="profile-menu-item profile-menu-logout" disabled={busy} onClick={()=>void logout()}><MenuIcon kind="logout"/>{busy?"Signing out…":"Sign out"}</button>}
   {sessionMode==="access"&&!canSignOut&&<a className="profile-menu-item profile-menu-logout" href="/cdn-cgi/access/logout"><MenuIcon kind="logout"/>Sign out</a>}
   {error&&<p className="profile-menu-error" role="alert">{error}</p>}
  </div>
 </div>
}
export function ProfileScreen({sessionMode}:{sessionMode:Mode}){
 const identity=useProfileIdentity(),client=getAuthClient();
 const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState(""),[attempt,setAttempt]=useState(0);
 const [name,setName]=useState(""),[busy,setBusy]=useState<"save"|"reset"|"logout"|null>(null),[error,setError]=useState(""),[message,setMessage]=useState(""),[confirm,setConfirm]=useState(false),[deadline,setDeadline]=useState(0),[now,setNow]=useState(Date.now());
 const running=useRef(false),alive=useRef(false),dialog=useRef<HTMLDialogElement>(null),logoutTrigger=useRef<HTMLButtonElement>(null);
 const privateAuth=(sessionMode==="supabase"||sessionMode===null)&&!!identity&&!!client;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 useEffect(()=>{
  let active=true;setUser(null);setName("");setLoadError("");
  if(!privateAuth||!client||!identity){setLoading(false);return}
  setLoading(true);
  void client.getUser().then(({data,error})=>{
   if(!active)return;if(error)throw error;
   if(!data.user||data.user.id!==identity.id)throw Error("Identity mismatch");
   setUser(data.user);setName(displayName(data.user));
  }).catch(e=>{if(active)setLoadError(authError(e))}).finally(()=>{if(active)setLoading(false)});
  return()=>{active=false};
 },[client,identity?.id,privateAuth,attempt]);
 useEffect(()=>{if(!deadline||deadline<=Date.now())return;const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t)},[deadline]);
 useEffect(()=>{const el=dialog.current;if(confirm&&el&&!el.open)el.showModal();else if(!confirm&&el?.open)el.close()},[confirm]);
 const seconds=Math.max(0,Math.ceil((deadline-now)/1000));
 const start=(action:"save"|"reset"|"logout")=>{if(running.current)return false;running.current=true;setBusy(action);setError("");setMessage("");return true};
 const finish=()=>{running.current=false;if(alive.current)setBusy(null)};
 async function verifiedClient(){
  if(!client||!identity||!user)throw Error("Sign-in required");
  const {data,error}=await client.getUser();if(error)throw error;
  if(data.user?.id!==identity.id||data.user.id!==user.id)throw Error("Identity mismatch");
  return {client,verified:data.user};
 }
 async function save(e:FormEvent){
  e.preventDefault();const clean=name.trim();if(!clean||clean.length>80){setError("Enter a display name of 1–80 characters.");return}if(clean===displayName(user)||!start("save"))return;
  try{const {client:c,verified}=await verifiedClient();if(!alive.current)return;
   const {data,error}=await c.updateUser({data:{display_name:clean}});if(error)throw error;
   if(data.user?.id!==verified.id)throw Error("Identity mismatch");if(alive.current){setUser(data.user);setName(displayName(data.user));setMessage("Display name saved to your account.")}
  }catch(e){if(alive.current)setError(authError(e))}finally{finish()}
 }
 async function reset(){
  if(seconds||!user?.email_confirmed_at||!start("reset"))return;
  try{const {client:c,verified}=await verifiedClient();if(!alive.current)return;
   if(!verified.email||!verified.email_confirmed_at)throw Error("Verified email required");
   const {error}=await c.resetPasswordForEmail(verified.email,{redirectTo:location.origin+"/auth/callback?flow=recovery"});if(error)throw error;
   if(alive.current){const t=Date.now();setNow(t);setDeadline(t+60000);setMessage("Password reset requested. Check your inbox and spam folder. Email delivery is not guaranteed.")}
  }catch(e){if(alive.current)setError(authError(e))}finally{finish()}
 }
 async function logout(){
  if(!client||!identity||!start("logout"))return;
  try{await signOutCurrentBrowser(identity);
  }catch(e){if(alive.current)setError(authError(e))}finally{finish()}
 }
 const shown=user??identity;
 const providers=Array.from(new Set((user?.identities??[]).map(i=>i.provider).concat(typeof user?.app_metadata.provider==="string"?[user.app_metadata.provider]:[])));
 return <section className="profile-screen" aria-label="Account profile" data-guide-target="profile" aria-busy={privateAuth&&loading}>
  <div className="panel profile-hero"><div className="profile-avatar profile-avatar-large" aria-hidden="true">{initials(shown)}</div><div className="profile-identity"><h2>{displayName(shown)||"Your account"}</h2><p>{shown?.email??(sessionMode==="demo"?"Public demo workspace":sessionMode==="access"?"Cloudflare Access workspace":"Local workspace")}</p><span className="profile-state">{privateAuth?(loading?"Verifying account…":user?"Signed-in account":"Account verification unavailable"):sessionMode==="demo"?"No personal account":"Managed session"}</span></div><a href="#settings" className="secondary">Appearance & preferences</a></div>
  {privateAuth&&loading&&<LoadingState label="Loading account details…" detail="Verifying your current sign-in identity." blocks={2}/>}
  {loadError&&<div className="panel" role="alert"><p>{loadError}</p><button className="secondary" onClick={()=>setAttempt(n=>n+1)}>Retry account details</button></div>}
  {user&&privateAuth&&<div className="profile-grid"><section className="panel"><h2>Personal details</h2><p className="muted">Your name is saved to your sign-in account, not to your financial ledger.</p><form className="profile-form" onSubmit={save}><label htmlFor="profile-name">Display name</label><input id="profile-name" autoComplete="name" placeholder="Enter your name" maxLength={80} required value={name} disabled={!!busy} onChange={e=>{setName(e.target.value);setError("");setMessage("")}}/><button className="primary" disabled={!!busy||!name.trim()||name.trim()===displayName(user)}>{busy==="save"?"Saving…":"Save profile"}</button></form><dl className="profile-details"><dt>Email address</dt><dd>{user.email??"Not available"}</dd><dt>Email verification</dt><dd>{user.email_confirmed_at?"Verified":"Not verified"}</dd><dt>Account created</dt><dd>{dateLabel(user.created_at)}</dd><dt>Last sign-in</dt><dd>{dateLabel(user.last_sign_in_at)}</dd></dl></section>
   <section className="panel"><h2>Sign-in & security</h2><p className="muted">Manage the credentials used to access SmartSpend.</p><dl className="profile-details"><dt>Sign-in methods</dt><dd>{providers.length?providers.map(providerLabel).join(" · "):"Not available"}</dd><dt>Session</dt><dd>Current browser</dd></dl><div className="profile-security-row"><div><strong>Password recovery</strong><p className="muted">Request a secure email link to set a new password. {providers.includes("google")?"You can continue using Google sign-in.":""}</p></div><button type="button" className="secondary" disabled={!!busy||seconds>0||!user.email||!user.email_confirmed_at} onClick={()=>void reset()}>{busy==="reset"?"Sending…":seconds?"Retry in "+seconds+"s":"Send reset email"}</button></div>{!user.email_confirmed_at&&<p className="muted">A verified email address is required.</p>}</section></div>}
  {!privateAuth&&<section className="panel"><h2>Account access</h2><p>{sessionMode==="demo"?"This is a shared demonstration. There is no personal account, password or private profile.":sessionMode==="access"?"Your identity and password are managed by Cloudflare Access and its identity provider.": "This local workspace has no personal authentication account."}</p>{sessionMode==="access"&&<a className="secondary" href="/cdn-cgi/access/logout">Sign out of Access</a>}</section>}
  {message&&<p className="auth-notice" role="status">{message}</p>}{error&&!confirm&&<p className="auth-error" role="alert">{error}</p>}
  {privateAuth&&<section className="panel profile-session"><div><h2>Session management</h2><p className="muted">Sign out of this browser. Your uploaded documents and financial records remain intact.</p></div><button ref={logoutTrigger} className="secondary" disabled={!!busy} onClick={()=>{setError("");setConfirm(true)}}>Sign out</button></section>}
  <dialog ref={dialog} className="quick-dialog" aria-labelledby="profile-signout-title" onCancel={e=>{e.preventDefault();if(!running.current)setConfirm(false)}} onClose={()=>{setConfirm(false);logoutTrigger.current?.focus()}}><h2 id="profile-signout-title">Sign out of SmartSpend?</h2><p className="muted">This ends the session in this browser, without deleting your data.</p>{error&&confirm&&<p className="auth-error" role="alert">{error}</p>}<div className="document-actions"><button className="secondary" disabled={!!busy} onClick={()=>setConfirm(false)}>Cancel</button><button className="primary" disabled={!!busy} onClick={()=>void logout()}>{busy==="logout"?"Signing out…":"Confirm sign out"}</button></div></dialog>
 </section>
}
