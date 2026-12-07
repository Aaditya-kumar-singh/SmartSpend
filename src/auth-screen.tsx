import React,{useEffect,useState} from "react";
import type {GoTrueClient,Session} from "@supabase/auth-js";
import {bindSession,initAuth} from "./auth-client";
type Config={url:string;key:string};
type Mode="login"|"signup"|"forgot"|"reset";
function AuthScreen({client,recovery,onComplete}:{client:GoTrueClient;recovery:boolean;onComplete:()=>void}){
 const [mode,setMode]=useState<Mode>(recovery?"reset":"login"),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 useEffect(()=>{if(recovery)setMode("reset")},[recovery]);
 const callback=location.origin+"/auth/callback";
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setMessage("");setError("");
 try{
  if(mode==="signup"){const {error}=await client.signUp({email,password,options:{emailRedirectTo:callback}});if(error)throw error;setMessage("Check your email to verify your account, then sign in.")}
  else if(mode==="forgot"){const {error}=await client.resetPasswordForEmail(email,{redirectTo:callback+"?flow=recovery"});if(error)throw error;setMessage("If an account exists, check your email for a reset link.")}
  else if(mode==="reset"){const {error}=await client.updateUser({password});if(error)throw error;setPassword("");onComplete()}
  else {const {error}=await client.signInWithPassword({email,password});if(error)throw error}
 }catch(e){setError(e instanceof Error?e.message:"Authentication failed. Try again.")}finally{setPassword("");setBusy(false)}}
 async function google(){setBusy(true);setError("");try{const {error}=await client.signInWithOAuth({provider:"google",options:{redirectTo:callback}});if(error)throw error}catch(e){setError(e instanceof Error?e.message:"Google sign-in unavailable");setBusy(false)}}
 const switchMode=(next:Mode)=>{setMode(next);setPassword("");setMessage("");setError("")};
 return <main className="auth-page"><section className="panel auth-panel"><div className="brand"><span className="brand-mark">S</span><span>SmartSpend<small>Private financial workspace</small></span></div><h1>{mode==="signup"?"Create your account":mode==="forgot"?"Reset your password":mode==="reset"?"Choose a new password":"Welcome back"}</h1><p className="muted">Sign in to access your own workspace. Use synthetic statements during the pilot.</p>
 {(mode==="login"||mode==="signup")&&<><button type="button" className="secondary auth-full" disabled={busy} onClick={()=>void google()}>Continue with Google</button><p className="auth-divider muted">or continue with email</p></>}
 <form className="auth-form" onSubmit={submit}>{mode!=="reset"&&<label>Email address<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} maxLength={254}/></label>}{mode!=="forgot"&&<label>{mode==="reset"?"New password":"Password"}<input type="password" required autoComplete={mode==="login"?"current-password":"new-password"} minLength={mode==="login"?1:12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/></label>}<button className="primary auth-full" disabled={busy}>{busy?"Please wait…":mode==="signup"?"Create account":mode==="forgot"?"Send reset email":mode==="reset"?"Update password":"Sign in"}</button></form>
 {message&&<p role="status">{message}</p>}{error&&<p role="alert" className="error">{error}</p>}
 {mode!=="reset"&&<div className="auth-links">{mode==="login"?<><button className="secondary" onClick={()=>switchMode("signup")}>Create account</button><button className="secondary" onClick={()=>switchMode("forgot")}>Forgot password?</button></>:<button className="secondary" onClick={()=>switchMode("login")}>Back to sign in</button>}</div>}</section></main>
}
export function AuthGate({children}:{children:React.ReactNode}){
 const [phase,setPhase]=useState<"checking"|"plain"|"auth"|"error">("checking"),[client,setClient]=useState<GoTrueClient|null>(null),[session,setSession]=useState<Session|null>(null),[recovery,setRecovery]=useState(location.pathname==="/auth/callback"&&new URLSearchParams(location.search).get("flow")==="recovery"),[blocked,setBlocked]=useState(false);
 useEffect(()=>{let active=true,unsubscribe:(()=>void)|undefined;const abort=new AbortController();
 (async()=>{try{
  const response=await fetch("/api/v1/health/ready",{cache:"no-store",signal:abort.signal});
  const data=await response.json().catch(()=>null) as {mode?:string;auth?:Config}|null;
  if(!active)return;
  if(response.status!==401||data?.mode!=="supabase"){setPhase("plain");return}
  if(!data.auth)throw Error("Authentication configuration missing");
  const c=await initAuth(data.auth);if(!active)return;
  const {data:{subscription}}=c.onAuthStateChange((event,next)=>{if(!active)return;if(event==="PASSWORD_RECOVERY")setRecovery(true);if(bindSession(next)){setSession(next);if(event==="SIGNED_IN"||event==="TOKEN_REFRESHED")setBlocked(false)}});
  unsubscribe=()=>subscription.unsubscribe();
  const {data:{session:current}}=await c.getSession();if(!active)return;
  bindSession(current);setSession(current);setClient(c);setPhase("auth");
 }catch{if(active)setPhase("error")}})();
 const expired=()=>setBlocked(true);window.addEventListener("smartspend-auth-required",expired);
 return()=>{active=false;abort.abort();unsubscribe?.();window.removeEventListener("smartspend-auth-required",expired)}
 },[]);
 if(phase==="plain")return <>{children}</>;
 if(phase==="error")return <main className="auth-page"><section className="panel auth-panel" role="alert"><h1>Unable to connect</h1><button onClick={()=>location.reload()}>Retry</button></section></main>;
 if(phase==="checking"||!client)return <main className="auth-page"><p role="status">Connecting to SmartSpend…</p></main>;
 if(blocked)return <main className="auth-page"><section className="panel auth-panel"><h1>Session unavailable</h1><p>Sign in again to continue.</p><button onClick={()=>{void client.signOut().finally(()=>location.replace(location.origin+"/"))}}>Sign out</button></section></main>;
 if(!session||recovery)return <AuthScreen client={client} recovery={!!session&&recovery} onComplete={()=>{setRecovery(false);history.replaceState(null,"",location.origin+"/")}}/>;
 if(location.pathname==="/auth/callback")history.replaceState(null,"",location.origin+"/");
 return <React.Fragment key={session.user.id}>{children}</React.Fragment>;
}
