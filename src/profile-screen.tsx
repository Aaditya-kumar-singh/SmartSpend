import {useEffect,useRef,useState,type FormEvent} from "react";
import type {User} from "@supabase/auth-js";
import {getAuthClient} from "./auth-client";
import {authError} from "./auth-feedback";
import {displayName,initials,useProfileIdentity} from "./profile-context";

type Mode="local"|"access"|"demo"|"supabase"|null;
const providerLabel=(p:string)=>p==="google"?"Google":p==="email"?"Email":p==="github"?"GitHub":"External provider";
function dateLabel(value?:string){if(!value)return "Not available";const date=new Date(value);return Number.isFinite(date.valueOf())?new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(date):"Not available"}
export function ProfileShortcut(){
 const user=useProfileIdentity();
 return <a className="profile-shortcut secondary" href="#profile" aria-label="Open profile" title="Your profile"><span className="profile-avatar" aria-hidden="true">{initials(user)}</span></a>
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
  try{const {data,error:sessionError}=await client.getSession();if(sessionError)throw sessionError;if(data.session?.user.id!==identity.id)throw Error("Identity mismatch");
   const {error}=await client.signOut({scope:"local"});if(error)throw error;location.replace(location.origin+"/");
  }catch(e){if(alive.current)setError(authError(e))}finally{finish()}
 }
 const shown=user??identity;
 const providers=Array.from(new Set((user?.identities??[]).map(i=>i.provider).concat(typeof user?.app_metadata.provider==="string"?[user.app_metadata.provider]:[])));
 return <section className="profile-screen" aria-label="Account profile">
  <div className="panel profile-hero"><div className="profile-avatar profile-avatar-large" aria-hidden="true">{initials(shown)}</div><div className="profile-identity"><h2>{displayName(shown)||"Your account"}</h2><p>{shown?.email??(sessionMode==="demo"?"Public demo workspace":sessionMode==="access"?"Cloudflare Access workspace":"Local workspace")}</p><span className="profile-state">{privateAuth?(loading?"Verifying account…":user?"Signed-in account":"Account verification unavailable"):sessionMode==="demo"?"No personal account":"Managed session"}</span></div><a href="#settings" className="secondary">Appearance & preferences</a></div>
  {privateAuth&&loading&&<p role="status">Loading account details…</p>}
  {loadError&&<div className="panel" role="alert"><p>{loadError}</p><button className="secondary" onClick={()=>setAttempt(n=>n+1)}>Retry account details</button></div>}
  {user&&privateAuth&&<div className="profile-grid"><section className="panel"><h2>Personal details</h2><p className="muted">Your name is saved to your sign-in account, not to your financial ledger.</p><form className="profile-form" onSubmit={save}><label htmlFor="profile-name">Display name</label><input id="profile-name" autoComplete="name" placeholder="Enter your name" maxLength={80} required value={name} disabled={!!busy} onChange={e=>{setName(e.target.value);setError("");setMessage("")}}/><button className="primary" disabled={!!busy||!name.trim()||name.trim()===displayName(user)}>{busy==="save"?"Saving…":"Save profile"}</button></form><dl className="profile-details"><dt>Email address</dt><dd>{user.email??"Not available"}</dd><dt>Email verification</dt><dd>{user.email_confirmed_at?"Verified":"Not verified"}</dd><dt>Account created</dt><dd>{dateLabel(user.created_at)}</dd><dt>Last sign-in</dt><dd>{dateLabel(user.last_sign_in_at)}</dd></dl></section>
   <section className="panel"><h2>Sign-in & security</h2><p className="muted">Manage the credentials used to access SmartSpend.</p><dl className="profile-details"><dt>Sign-in methods</dt><dd>{providers.length?providers.map(providerLabel).join(" · "):"Not available"}</dd><dt>Session</dt><dd>Current browser</dd></dl><div className="profile-security-row"><div><strong>Password recovery</strong><p className="muted">Request a secure email link to set a new password. {providers.includes("google")?"You can continue using Google sign-in.":""}</p></div><button type="button" className="secondary" disabled={!!busy||seconds>0||!user.email||!user.email_confirmed_at} onClick={()=>void reset()}>{busy==="reset"?"Sending…":seconds?"Retry in "+seconds+"s":"Send reset email"}</button></div>{!user.email_confirmed_at&&<p className="muted">A verified email address is required.</p>}</section></div>}
  {!privateAuth&&<section className="panel"><h2>Account access</h2><p>{sessionMode==="demo"?"This is a shared demonstration. There is no personal account, password or private profile.":sessionMode==="access"?"Your identity and password are managed by Cloudflare Access and its identity provider.": "This local workspace has no personal authentication account."}</p>{sessionMode==="access"&&<a className="secondary" href="/cdn-cgi/access/logout">Sign out of Access</a>}</section>}
  {message&&<p className="auth-notice" role="status">{message}</p>}{error&&!confirm&&<p className="auth-error" role="alert">{error}</p>}
  {privateAuth&&<section className="panel profile-session"><div><h2>Session management</h2><p className="muted">Sign out of this browser. Your uploaded documents and financial records remain intact.</p></div><button ref={logoutTrigger} className="secondary" disabled={!!busy} onClick={()=>{setError("");setConfirm(true)}}>Sign out</button></section>}
  <dialog ref={dialog} className="quick-dialog" aria-labelledby="profile-signout-title" onCancel={e=>{e.preventDefault();if(!running.current)setConfirm(false)}} onClose={()=>{setConfirm(false);logoutTrigger.current?.focus()}}><h2 id="profile-signout-title">Sign out of SmartSpend?</h2><p className="muted">This ends the session in this browser, without deleting your data.</p>{error&&confirm&&<p className="auth-error" role="alert">{error}</p>}<div className="document-actions"><button className="secondary" disabled={!!busy} onClick={()=>setConfirm(false)}>Cancel</button><button className="primary" disabled={!!busy} onClick={()=>void logout()}>{busy==="logout"?"Signing out…":"Confirm sign out"}</button></div></dialog>
 </section>
}
