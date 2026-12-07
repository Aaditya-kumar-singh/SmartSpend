import type {Bindings} from "./auth";
export type SupabaseConfig={url:string;key:string;origin:string};
export function supabaseConfig(env:Bindings):SupabaseConfig|null{
 const url=env.SUPABASE_URL??"",key=env.SUPABASE_PUBLISHABLE_KEY??"",origin=env.AUTH_ORIGIN??"";
 if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url)||!/^sb_publishable_[A-Za-z0-9_-]{20,100}$/.test(key))return null;
 try{const u=new URL(origin);if(u.protocol!=="https:"||u.origin!==origin)return null}catch{return null}
 return {url,key,origin};
}
// The configured project's Auth service validates the bearer token, not client metadata.
export async function verifySupabase(token:string,c:SupabaseConfig):Promise<{id:string;workspaceId:string}|null>{
 if(token.length>8192||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(token))return null;
 try{
  const r=await fetch(c.url+"/auth/v1/user",{headers:{apikey:c.key,Authorization:"Bearer "+token,Accept:"application/json"},redirect:"manual",signal:AbortSignal.timeout(5000)});
  if(!r.ok){if(r.status===400||r.status===401||r.status===403)return null;throw Error("AUTH_PROVIDER_UNAVAILABLE")}
  const u=await r.json() as {id?:string;role?:string;is_anonymous?:boolean;email_confirmed_at?:string;email?:string};
  if(typeof u.id!=="string"||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(u.id))||u.role!=="authenticated"||u.is_anonymous===true||!u.email_confirmed_at||!u.email)return null;
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(c.url+"\n"+u.id.toLowerCase())));
  return {id:u.id,workspaceId:"supabase-"+Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("")};
 }catch{throw Error("AUTH_PROVIDER_UNAVAILABLE")}
}
export async function provisionSupabase(db:D1Database,id:string):Promise<"ready"|"capacity"|"unavailable">{
 const ready=()=>db.prepare("SELECT u.workspace_id FROM workspace_usage u JOIN classification_settings s ON s.workspace_id=u.workspace_id WHERE u.workspace_id=? AND EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='supabase_workspace_defaults') AND EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='supabase_workspace_cap') AND EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='supabase_audit_actor')").bind(id).first();
 try{if(await ready())return "ready";
 await db.prepare("INSERT INTO workspaces(id,name,reporting_currency) SELECT ?,'Private financial workspace','INR' WHERE EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='supabase_workspace_defaults') AND EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='supabase_workspace_cap') AND EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='supabase_audit_actor') ON CONFLICT(id) DO NOTHING").bind(id).run();return await ready()?"ready":"unavailable"}catch(e){return e instanceof Error&&e.message.includes("authenticated workspace capacity reached")?"capacity":"unavailable"}
}
