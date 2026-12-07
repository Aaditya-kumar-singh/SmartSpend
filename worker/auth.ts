// Cloudflare Access identity verification, no client-supplied workspace IDs.
export type Bindings={DB:D1Database;ASSETS?:Fetcher;APP_MODE?:string;DEMO_ORIGIN?:string;ACCESS_ISSUER?:string;ACCESS_AUDIENCE?:string;ACCESS_ORIGIN?:string;ACCESS_ALLOWED_EMAILS?:string;SUPABASE_URL?:string;SUPABASE_PUBLISHABLE_KEY?:string;AUTH_ORIGIN?:string};
export type ScopedEnv={Bindings:Bindings;Variables:{workspaceId:string;sessionMode:"local"|"access"|"demo"|"supabase"}};
type Config={issuer:string;audience:string;origin:string;emails:Set<string>};
export function accessConfig(env:Bindings):Config|null{
 const issuer=env.ACCESS_ISSUER??"",audience=env.ACCESS_AUDIENCE??"",origin=env.ACCESS_ORIGIN??"";
 if(!/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.cloudflareaccess\.com$/.test(issuer)||!(/^[0-9a-f]{64}$/.test(audience)))return null;
 try{const u=new URL(origin);if(u.protocol!=="https:"||u.origin!==origin||!u.hostname.includes(".")||u.hostname.endsWith(".localhost"))return null}catch{return null}
 const emails=new Set((env.ACCESS_ALLOWED_EMAILS??"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean));
 if(emails.size<1||emails.size>2||[...emails].some(x=>x.length>254||!(/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(x))))return null;
 return {issuer,audience,origin,emails};
}
const enc=new TextEncoder();
function base64url(s:string):Uint8Array<ArrayBuffer>{
 if(!/^[A-Za-z0-9_-]+$/.test(s)||s.length%4===1)throw Error("Invalid encoding");
 const str=atob(s.replaceAll("-","+").replaceAll("_","/")+"=".repeat((4-s.length%4)%4));
 const bytes=Uint8Array.from(str,c=>c.charCodeAt(0));
 // Reject non-canonical encodings, including non-zero padding bits.
 if(btoa(str).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"")!==s)throw Error("Invalid encoding");
 return bytes;
}
function object(s:string):Record<string,unknown>{
 const x:unknown=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(base64url(s)));
 if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Invalid token object");return x as Record<string,unknown>;
}
type KeySet={loaded:number;keys:Map<string,CryptoKey>};
let cached:{issuer:string;set:KeySet}|undefined;
let inflight:{issuer:string;promise:Promise<KeySet>}|undefined;
let failedRefresh:{issuer:string;until:number}|undefined;
async function loadKeys(issuer:string):Promise<KeySet>{
 const r=await fetch(issuer+"/cdn-cgi/access/certs",{redirect:"error",signal:AbortSignal.timeout(5000),headers:{Accept:"application/json"}});
 if(!r.ok||!r.body)throw Error("Key service unavailable");
 const reader=r.body.getReader(),buf=new Uint8Array(65536);let offset=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>buf.length){await reader.cancel();throw Error("Key response too large")}buf.set(value,offset);offset+=value.length}}finally{reader.releaseLock()}
 const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buf.subarray(0,offset))) as {keys?:unknown[]};
 if(!Array.isArray(data.keys)||!data.keys.length||data.keys.length>8)throw Error("Invalid key set");
 const keys=new Map<string,CryptoKey>();
 for(const entry of data.keys){
  if(!entry||typeof entry!=="object")continue;
  const k=entry as JsonWebKey&{kid?:string};
  if(k.kty!=="RSA"||typeof k.kid!=="string"||!(/^[A-Za-z0-9_-]{1,128}$/.test(k.kid))||typeof k.n!=="string"||typeof k.e!=="string"||(k.alg&&k.alg!=="RS256")||(k.use&&k.use!=="sig")||k.d!==undefined)continue;
  const modulus=base64url(k.n);if(modulus.length<256||modulus.length>512||base64url(k.e).length>4||keys.has(k.kid))throw Error("Invalid signing key");
  keys.set(k.kid,await crypto.subtle.importKey("jwk",{kty:"RSA",n:k.n,e:k.e,alg:"RS256",ext:true},{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]));
 }
 if(!keys.size)throw Error("No usable keys");return {loaded:Date.now(),keys};
}
async function signingKey(issuer:string,kid:string):Promise<CryptoKey|undefined>{
 const prior=cached?.issuer===issuer?cached.set:undefined;
 if(prior&&Date.now()-prior.loaded<300000&&(prior.keys.has(kid)||Date.now()-prior.loaded<60000))return prior.keys.get(kid);
 if(inflight?.issuer===issuer)return (await inflight.promise).keys.get(kid);
 // Bound retries during provider failure; expired keys are never accepted.
 if(failedRefresh?.issuer===issuer&&Date.now()<failedRefresh.until)return undefined;
 const promise=loadKeys(issuer);
 inflight={issuer,promise};
 try{const set=await promise;cached={issuer,set};if(failedRefresh?.issuer===issuer)failedRefresh=undefined;return set.keys.get(kid)}catch(e){failedRefresh={issuer,until:Date.now()+60000};throw e}finally{if(inflight?.promise===promise)inflight=undefined}
}
export async function verifyAccess(token:string,config:Config,onFailure?:(reason:string)=>void):Promise<string|null>{
 const fail=(reason:string):null=>{onFailure?.(reason);return null};
 let stage="TOKEN_ENCODING";
 try{
  if(token.length>8192)return fail("TOKEN_SIZE");
  const parts=token.split(".");if(parts.length!==3)return fail("TOKEN_FORMAT");
  const [h,p,s]=parts as [string,string,string],header=object(h),claims=object(p),now=Math.floor(Date.now()/1000);
  if(header.alg!=="RS256"||typeof header.kid!=="string"||!(/^[A-Za-z0-9_-]{1,128}$/.test(header.kid))||["crit","jku","x5u","jwk","b64"].some(k=>Object.hasOwn(header,k))||(header.typ!==undefined&&header.typ!=="JWT"))return fail("TOKEN_HEADER");
  if(claims.iss!==config.issuer)return fail("TOKEN_ISSUER");
  if(claims.type!=="app")return fail("TOKEN_TYPE");
  if(!Array.isArray(claims.aud)||!claims.aud.includes(config.audience)||!claims.aud.every(x=>typeof x==="string"))return fail("TOKEN_AUDIENCE");
  if(typeof claims.sub!=="string"||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(claims.sub)))return fail("TOKEN_SUBJECT");
  if(typeof claims.email!=="string"||!config.emails.has(claims.email.toLowerCase()))return fail("TOKEN_IDENTITY");
  if(typeof claims.exp!=="number"||typeof claims.iat!=="number"||typeof claims.nbf!=="number"||![claims.exp,claims.iat,claims.nbf].every(Number.isSafeInteger))return fail("TOKEN_TIME_FIELDS");
  if(claims.exp<=now||claims.iat>now+30||claims.nbf>now||claims.exp<=claims.iat||claims.nbf>claims.exp)return fail("TOKEN_TIME_RANGE");
  if(claims.exp-claims.iat>86400)return fail("TOKEN_LIFETIME");
  const signature=base64url(s);stage="KEY_LOOKUP";const key=await signingKey(config.issuer,header.kid);
  if(!key)return fail("KEY_UNAVAILABLE");
  stage="SIGNATURE_VERIFY";if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,signature,enc.encode(h+"."+p)))return fail("TOKEN_SIGNATURE");
  stage="IDENTITY_HASH";const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(config.issuer+"\n"+claims.sub.toLowerCase())));
  return "access-"+Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("");
 }catch{return fail(stage)}
}
export async function provisionWorkspace(db:D1Database,id:string):Promise<boolean>{
 // Fast path; new identities use a single atomic insert with migration-owned defaults.
 const ready=()=>db.prepare("SELECT u.workspace_id FROM workspace_usage u JOIN classification_settings s ON s.workspace_id=u.workspace_id WHERE u.workspace_id=? AND EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='access_workspace_defaults') AND EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='access_audit_actor')").bind(id).first();
 try{if(await ready())return true;
 await db.prepare("INSERT INTO workspaces(id,name,reporting_currency) SELECT ?,'Private evaluator workspace','INR' WHERE EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='access_workspace_defaults') AND EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='access_audit_actor') ON CONFLICT(id) DO NOTHING").bind(id).run();return !!await ready()}catch{return false}
}
