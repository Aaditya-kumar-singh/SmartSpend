import React,{useEffect,useRef,useState} from "react";
import type {GoTrueClient,Session} from "@supabase/auth-js";
import {bindSession,initAuth} from "./auth-client";
import {AuthArt} from "./auth-art";
import {ProfileIdentity} from "./profile-context";
import {pageTitle} from "./brand";
import {authError,callbackError,validateAuth,MIN_PASSWORD,type AuthMode,type AuthFields} from "./auth-feedback";
type Config={url:string;key:string};
function Eye({open}:{open:boolean}){return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>{open&&<path d="m3 3 18 18"/>}</svg>}
function GoogleMark(){return <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5h6.6c3.9-3.6 6.1-8.8 6.1-14.9z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.6l-6.6-5c-1.8 1.2-4.2 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.2A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.6 28a12 12 0 0 1 0-8V14.8H5.8a20 20 0 0 0 0 18.4z"/><path fill="#EA4335" d="M24 11.6c3 0 5.7 1 7.8 3.1l5.9-5.9A19.3 19.3 0 0 0 24 4 20 20 0 0 0 5.8 14.8l6.8 5.2c1.6-4.8 6.1-8.4 11.4-8.4z"/></svg>}
function PasswordField({id,label,value,change,error,busy,newPassword,hint}:{id:string;label:string;value:string;change:(s:string)=>void;error?:string;busy:boolean;newPassword:boolean;hint?:string}){
 const [shown,setShown]=useState(false);
 return <div className="auth-field"><label htmlFor={id}>{label}</label><div className="auth-password"><input id={id} type={shown?"text":"password"} placeholder={id==="auth-confirm"?"Confirm your password":newPassword?"Create a password":"Enter your password"} required autoComplete={newPassword?"new-password":"current-password"} maxLength={128} value={value} disabled={busy} onChange={e=>change(e.target.value)} aria-invalid={!!error} aria-describedby={[hint?id+"-hint":null,error?id+"-error":null].filter(Boolean).join(" ")||undefined}/><button type="button" disabled={busy} className="auth-eye" aria-label={(shown?"Hide ":"Show ")+label.toLowerCase()} aria-pressed={shown} onClick={()=>setShown(v=>!v)}><Eye open={shown}/></button></div>{hint&&<small id={id+"-hint"} className="muted">{hint}</small>}{error&&<small id={id+"-error"} className="auth-field-error">{error}</small>}</div>
}
function AuthScreen({client,recovery,onComplete,initialError=""}:{client:GoTrueClient;recovery:boolean;onComplete:()=>void;initialError?:string}){
 const [mode,setMode]=useState<AuthMode>(recovery?"reset":"login"),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[confirm,setConfirm]=useState(""),[busy,setBusy]=useState(false),[pending,setPending]=useState<"signup"|"forgot"|null>(null),[message,setMessage]=useState(""),[error,setError]=useState(initialError),[fields,setFields]=useState<AuthFields>({}),[deadline,setDeadline]=useState(0),[now,setNow]=useState(Date.now());
 const running=useRef(false),form=useRef<HTMLFormElement>(null);
 const callback=location.origin+"/auth/callback";
 const newPassword=mode==="signup"||mode==="reset";
 const seconds=Math.max(0,Math.ceil((deadline-now)/1000));
 useEffect(()=>{if(recovery)setMode("reset")},[recovery]);
 useEffect(()=>{document.title=pageTitle(pending?"Check your email":mode==="signup"?"Create account":mode==="forgot"?"Forgot password":mode==="reset"?"Reset password":"Sign in")},[mode,pending]);
 useEffect(()=>{if(!deadline||deadline<=Date.now())return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer)},[deadline]);
 const clearField=(key:keyof AuthFields)=>{setFields(f=>({...f,[key]:undefined}));setError("")};
 const switchMode=(next:AuthMode)=>{if(running.current)return;setMode(next);setPassword("");setConfirm("");setPending(null);setMessage("");setError("");setFields({})};
 const cooldown=()=>{const t=Date.now();setNow(t);setDeadline(t+60000)};
 const start=()=>{if(running.current)return false;running.current=true;setBusy(true);setError("");setMessage("");return true};
 const finish=()=>{running.current=false;setBusy(false)};
 async function submit(e:React.FormEvent){e.preventDefault();if(running.current)return;const checked=validateAuth(mode,email,password,confirm);setFields(checked);setError("");setMessage("");if(Object.keys(checked).length){const id=checked.email?"auth-email":checked.password?"auth-password":"auth-confirm";form.current?.querySelector<HTMLInputElement>("#"+id)?.focus();return}if(!start())return;
 try{
  if(mode==="signup"){const {error}=await client.signUp({email:email.trim(),password,options:{emailRedirectTo:callback}});if(error)throw error;setPending("signup");cooldown()}
  else if(mode==="forgot"){const {error}=await client.resetPasswordForEmail(email.trim(),{redirectTo:callback+"?flow=recovery"});if(error)throw error;setPending("forgot");cooldown()}
  else if(mode==="reset"){const {error}=await client.updateUser({password});if(error)throw error;onComplete()}
  else {const {error}=await client.signInWithPassword({email:email.trim(),password});if(error)throw error}
  setPassword("");setConfirm("");
 }catch(e){setError(authError(e))}finally{finish()}}
 async function resend(){if(seconds||!email.trim()||!start())return;try{const {error}=pending==="forgot"?await client.resetPasswordForEmail(email.trim(),{redirectTo:callback+"?flow=recovery"}):await client.resend({type:"signup",email:email.trim(),options:{emailRedirectTo:callback}});if(error)throw error;setMessage("If eligible, a new email will be sent. Check your inbox and spam folder.")}catch(e){setError(authError(e))}finally{cooldown();finish()}}
 async function google(){if(!start())return;try{const {error}=await client.signInWithOAuth({provider:"google",options:{redirectTo:callback}});if(error)throw error}catch(e){setError(authError(e));finish()}}
 return <main className="auth-page auth-layout"><AuthArt/><div className="auth-side"><section className="auth-panel auth-card"><div className="brand"><span className="brand-mark"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 16l5-5 4 3 5-7 M15 7h4v4"/></svg></span><span>SmartSpend</span></div>
 <h1>{pending?"Check your email":mode==="signup"?"Create your account":mode==="forgot"?"Reset your password":mode==="reset"?"Choose a new password":"Welcome back"}</h1>
 {pending?<><p role="status" className="auth-notice">{pending==="signup"?"If a new account can be created, a verification link will be sent to your email. If you already registered, sign in with your original method or reset your password.":"If an account exists and email recovery is available, a reset link will be sent."}</p><p className="muted">Check your inbox and spam folder. Email delivery is not guaranteed.</p><button type="button" className="secondary auth-full" disabled={busy||seconds>0} onClick={()=>void resend()}>{busy?"Sending…":seconds>0?"Resend email in "+seconds+"s":"Resend email"}</button>{message&&<p role="status" className="auth-notice">{message}</p>}{error&&<p role="alert" className="auth-error">{error}</p>}<div className="auth-links"><button className="primary" disabled={busy} onClick={()=>switchMode("login")}>Back to sign in</button>{pending==="signup"&&<button className="secondary" disabled={busy} onClick={()=>switchMode("forgot")}>Reset password</button>}</div></>:<>
 <p className="muted auth-intro">{mode==="forgot"?"Enter your email to request a recovery link.":mode==="reset"?"Choose a new, unique password.":mode==="signup"?"Create an account to organize your statements.":"Sign in to access your statements and spending reports."}</p>
 {(mode==="login"||mode==="signup")&&<><button type="button" className="secondary auth-full auth-google" disabled={busy} onClick={()=>void google()}><GoogleMark/>Continue with Google</button><p className="auth-divider muted">or continue with email</p></>}
 <form ref={form} className="auth-form" onSubmit={submit} noValidate aria-busy={busy}>
 {mode!=="reset"&&<div className="auth-field"><label htmlFor="auth-email">Email address</label><input id="auth-email" type="email" placeholder="you@example.com" required autoComplete="email" value={email} disabled={busy} onChange={e=>{setEmail(e.target.value);clearField("email")}} maxLength={254} aria-invalid={!!fields.email} aria-describedby={fields.email?"auth-email-error":undefined}/>{fields.email&&<small id="auth-email-error" className="auth-field-error">{fields.email}</small>}</div>}
 {mode!=="forgot"&&<PasswordField key={mode+"-password"} id="auth-password" label={mode==="reset"?"New password":"Password"} value={password} change={v=>{setPassword(v);clearField("password");setFields(f=>({...f,confirm:undefined}))}} error={fields.password} busy={busy} newPassword={newPassword} hint={newPassword?(password.length>=MIN_PASSWORD?"✓ Minimum length met. Use a unique password.":"At least 12 characters. Use a unique password."):undefined}/>}
 {newPassword&&<PasswordField key={mode+"-confirm"} id="auth-confirm" label="Confirm password" value={confirm} change={v=>{setConfirm(v);clearField("confirm")}} error={fields.confirm??(confirm&&confirm!==password?"Passwords do not match.":undefined)} busy={busy} newPassword={true}/>}
 {error&&<p role="alert" className="auth-error">{error}</p>}
 {message&&<p role="status" className="auth-notice">{message}</p>}
 <button className="primary auth-full" disabled={busy}>{busy&&<span className="auth-submit-spinner" aria-hidden="true"/>}{busy?"Please wait…":mode==="signup"?"Create account":mode==="forgot"?"Send reset email":mode==="reset"?"Update password":"Sign in"}</button></form>
 {mode!=="reset"&&<div className="auth-links">{mode==="login"?<><div className="auth-link-copy">New here? <button type="button" className="text-action" disabled={busy} onClick={()=>switchMode("signup")}>Create account</button></div><button type="button" className="text-action" disabled={busy} onClick={()=>switchMode("forgot")}>Forgot password?</button></>:<button type="button" className="text-action" disabled={busy} onClick={()=>switchMode("login")}>Back to sign in</button>}</div>}
 </>}</section><p className="auth-footnote">SmartSpend · Pilot workspace. Use synthetic statements only.</p></div></main>
}
export function AuthGate({children}:{children:React.ReactNode}){
 const [initialError]=useState(()=>callbackError(location.search,location.hash));
 const [phase,setPhase]=useState<"checking"|"plain"|"auth"|"error">("checking"),[client,setClient]=useState<GoTrueClient|null>(null),[session,setSession]=useState<Session|null>(null),[recovery,setRecovery]=useState(location.pathname==="/auth/callback"&&new URLSearchParams(location.search).get("flow")==="recovery"),[blocked,setBlocked]=useState(false);
 useEffect(()=>{let active=true,unsubscribe:(()=>void)|undefined;const abort=new AbortController();
 (async()=>{try{
  const response=await fetch("/api/v1/health/ready",{cache:"no-store",signal:abort.signal});
  const data=await response.json().catch(()=>null) as {mode?:string;auth?:Config}|null;
  if(!active)return;
  if(response.status!==401||data?.mode!=="supabase"){if(response.ok){setPhase("plain");return}throw Error("Authentication service unavailable")}
  if(!data.auth)throw Error("Authentication configuration missing");
  const c=await initAuth(data.auth);if(!active)return;
  const {data:{subscription}}=c.onAuthStateChange((event,next)=>{if(!active)return;if(event==="PASSWORD_RECOVERY")setRecovery(true);if(bindSession(next)){setSession(next);if(event==="SIGNED_IN"||event==="TOKEN_REFRESHED")setBlocked(false)}});
  unsubscribe=()=>subscription.unsubscribe();
  const {data:{session:current}}=await c.getSession();if(!active)return;
  bindSession(current);setSession(current);setClient(c);setPhase("auth");
  if(initialError&&!current)history.replaceState(null,"",location.origin+"/");
 }catch{if(active)setPhase("error")}})();
 const expired=()=>setBlocked(true);window.addEventListener("smartspend-auth-required",expired);
 return()=>{active=false;abort.abort();unsubscribe?.();window.removeEventListener("smartspend-auth-required",expired)}
 },[]);
 if(phase==="plain")return <>{children}</>;
 if(phase==="error")return <main className="auth-page"><section className="panel auth-panel" role="alert"><h1>Unable to connect</h1><button className="primary" onClick={()=>location.reload()}>Retry</button></section></main>;
 if(phase==="checking"||!client)return <main className="auth-page"><p role="status">Connecting to SmartSpend…</p></main>;
 if(blocked)return <main className="auth-page"><section className="panel auth-panel"><h1>Session unavailable</h1><p>Sign in again to continue.</p><div className="auth-links"><button className="primary" onClick={()=>location.reload()}>Retry session</button><button className="secondary" onClick={()=>{void client.signOut().finally(()=>location.replace(location.origin+"/"))}}>Sign out</button></div></section></main>;
 if(!session||recovery)return <AuthScreen client={client} recovery={!!session&&recovery} initialError={initialError} onComplete={()=>{setRecovery(false);history.replaceState(null,"",location.origin+"/")}}/>;
 if(location.pathname==="/auth/callback")history.replaceState(null,"",location.origin+"/");
 return <ProfileIdentity.Provider key={session.user.id} value={session.user}>{children}</ProfileIdentity.Provider>;
}
