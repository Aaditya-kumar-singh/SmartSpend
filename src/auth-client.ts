import type {GoTrueClient,Session} from "@supabase/auth-js";
type Config={url:string;key:string};
let client:GoTrueClient|null=null,init:Promise<GoTrueClient>|null=null,identity:string|null=null,transitioning=false;
export function initAuth(config:Config){
 if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(config.url)||!/^sb_publishable_[A-Za-z0-9_-]{20,100}$/.test(config.key))throw Error("Invalid authentication configuration");
 return init??=import("@supabase/auth-js").then(({GoTrueClient})=>client=new GoTrueClient({url:config.url+"/auth/v1",headers:{apikey:config.key},storageKey:"smartspend-"+new URL(config.url).hostname,flowType:"pkce",autoRefreshToken:true,persistSession:true,detectSessionInUrl:true}));
}
export function bindSession(session:Session|null){
 const next=session?.user.id??null;
 if(transitioning)return false;
 if(identity&&identity!==next){transitioning=true;identity=null;location.replace(location.origin+"/");return false}
 identity=next;return true;
}
export function getAuthClient(){return client}
export async function apiFetch(path:string,options:RequestInit={}):Promise<Response>{
 if(!path.startsWith("/api/v1/")||path.startsWith("//"))throw Error("Invalid API path");
 const headers=new Headers(options.headers);
 if(client){
  const bound=identity;
  const {data,error}=await client.getSession();
  if(error||!bound||identity!==bound||data.session?.user.id!==bound)throw Error("Sign in again to continue");
  headers.set("Authorization","Bearer "+data.session.access_token);
 }
 const response=await fetch(path,{...options,headers,credentials:"same-origin",cache:"no-store",redirect:"error"});
 if(client&&response.status===401)window.dispatchEvent(new Event("smartspend-auth-required"));
 return response;
}
