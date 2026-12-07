import { Hono } from "hono";
import documents from "./documents";
import ledger from "./ledger";
import reconciliation from "./reconciliation";
import classification from "./classification";
import analytics from "./analytics";
import review from "./review";
import {accessConfig,verifyAccess,provisionWorkspace,type ScopedEnv} from "./auth";
import {supabaseConfig,verifySupabase,provisionSupabase} from "./supabase-auth";
export const app = new Hono<ScopedEnv>().basePath("/api/v1");
app.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options","DENY");
  c.header("Referrer-Policy","no-referrer");
  c.header("Permissions-Policy","camera=(), microphone=(), geolocation=()");
  const url = new URL(c.req.url);
  if(c.env.APP_MODE==="local"&&url.protocol==="http:"&&["127.0.0.1","localhost","[::1]"].includes(url.hostname)){
    c.set("workspaceId","local-demo");c.set("sessionMode","local");
    return next();
  }
  // Explicit public, synthetic-only deployment. Never select an authenticated workspace.
  if(c.env.APP_MODE==="demo"){
    if(url.protocol!=="https:"||!c.env.DEMO_ORIGIN||url.origin!==c.env.DEMO_ORIGIN)return c.json({code:"REMOTE_DISABLED",message:"Demo is not configured for this origin."},403);
    c.header("Strict-Transport-Security","max-age=31536000");
    // This is a cross-origin request guard, not authentication.
    if(!["GET","HEAD"].includes(c.req.method)&&(c.req.header("Origin")!==url.origin||c.req.header("X-SmartSpend-Request")!=="1"))return c.json({code:"INVALID_ORIGIN"},403);
    c.set("workspaceId","local-demo");c.set("sessionMode","demo");
    return next();
  }
  if(c.env.APP_MODE==="supabase"){
    const cfg=supabaseConfig(c.env);
    if(!cfg||url.origin!==cfg.origin)return c.json({code:"REMOTE_DISABLED"},403);
    c.header("Strict-Transport-Security","max-age=31536000");
    if(!["GET","HEAD"].includes(c.req.method)&&(c.req.header("Origin")!==cfg.origin||c.req.header("X-SmartSpend-Request")!=="1"))return c.json({code:"INVALID_ORIGIN"},403);
    const header=c.req.header("Authorization")??"";
    let user:Awaited<ReturnType<typeof verifySupabase>>=null;
    try{user=header.startsWith("Bearer ")?await verifySupabase(header.slice(7),cfg):null}catch{return c.json({code:"AUTH_PROVIDER_UNAVAILABLE",message:"Sign-in verification is temporarily unavailable. Retry shortly.",mode:"supabase"},503)}
    if(!user)return c.json({code:"AUTH_REQUIRED",mode:"supabase",...(url.pathname==="/api/v1/health/ready"?{auth:{url:cfg.url,key:cfg.key}}:{})},401);
    const provision=await provisionSupabase(c.env.DB,user.workspaceId);
    if(provision!=="ready")return c.json({code:provision==="capacity"?"WORKSPACE_CAPACITY_REACHED":"WORKSPACE_UNAVAILABLE",mode:"supabase"},503);
    c.set("workspaceId",user.workspaceId);c.set("sessionMode","supabase");return next();
  }
  // Readiness diagnostics contain only fixed reason categories, never token/claim values.
  const diagnostic=(reason:string)=>{if(url.pathname==="/api/v1/health/ready")console.info("SMARTSPEND_READY "+reason)};
  const config=c.env.APP_MODE==="access"?accessConfig(c.env):null;
  if(!config||url.origin!==config.origin){diagnostic(!config?"CONFIG_INVALID":"ORIGIN_MISMATCH");return c.json({code:"REMOTE_DISABLED",message:"Remote API access is not configured for this origin."},403)}
  c.header("Strict-Transport-Security","max-age=31536000");
  const token=c.req.header("Cf-Access-Jwt-Assertion");
  if(!token)diagnostic("ASSERTION_MISSING");
  const workspaceId=token?await verifyAccess(token,config,diagnostic):null;
  if(!workspaceId)return c.json({code:"AUTH_REQUIRED",message:"A valid authorized Cloudflare Access session is required."},401);
  if(!["GET","HEAD"].includes(c.req.method)&&(c.req.header("Origin")!==config.origin||c.req.header("X-SmartSpend-Request")!=="1"))return c.json({code:"INVALID_ORIGIN"},403);
  if(!await provisionWorkspace(c.env.DB,workspaceId)){diagnostic("PROVISION_FAILED");return c.json({code:"WORKSPACE_UNAVAILABLE",message:"Workspace provisioning unavailable."},503)}
  diagnostic("IDENTITY_PROVISIONED");
  c.set("workspaceId",workspaceId);c.set("sessionMode","access");
  await next();
});
app.get("/health/live", c => c.json({ status: "alive" }));
app.get("/health/ready", async c => {
  try {
    const row = await c.env.DB.prepare("SELECT count(*) AS n FROM sqlite_schema WHERE (type='table' AND name IN ('transactions','workspace_usage','document_chunks','normalized_rows','document_mappings','ledger_approvals','overlap_decisions','reconciliation_links','reversal_decisions','gateway_batches','classification_state','classification_commands','transaction_corrections','source_corrections','document_discards')) OR (type='view' AND name IN ('ledger_metric_rows','reporting_allocations')) OR (type='trigger' AND name IN ('transaction_correction_guard','source_correction_guard','document_committed_requires_approved_sources','document_partial_can_complete','access_workspace_cap','access_workspace_defaults','access_audit_actor','discard_guard','discard_apply','raw_budget_guard','raw_budget_insert','raw_budget_delete'))").first<{n:number}>();
    if (row?.n!==29) return c.json({ status: "unavailable", code: "MIGRATIONS_REQUIRED" }, 503);
    const workspace = await c.env.DB.prepare("SELECT workspace_id FROM workspace_usage WHERE workspace_id=?").bind(c.get("workspaceId")).first<{workspace_id:string}>();
    if (!workspace) return c.json({ status: "unavailable", code: "WORKSPACE_REQUIRED" }, 503);
    return c.json(c.get("sessionMode")==="supabase"?{status:"ready",mode:"supabase"}:c.get("sessionMode")==="access"?{status:"ready",mode:"access"}:c.get("sessionMode")==="demo"?{status:"ready",mode:"demo"}:{status:"ready"});
  } catch { return c.json({ status: "unavailable", code: "DATABASE_UNAVAILABLE" }, 503); }
});
app.route("/documents", documents);
app.route("/ledger", ledger);
app.route("/reconciliation", reconciliation);
app.route("/classification", classification);
app.route("/analytics", analytics);
app.route("/review", review);
app.notFound(c => c.json({ code: "NOT_FOUND", message: "API route not found." }, 404));
app.onError((_err,c) => c.json({ code: "INTERNAL_ERROR", message: "Request failed." },500));
// Static assets are served asset-first. Hash routes need no SPA catch-all.
const worker=new Hono<ScopedEnv>();
worker.route("/",app);
worker.get("/auth/callback",async c=>{
 if(!c.env.ASSETS)return c.text("Application shell unavailable",503,{"Cache-Control":"no-store"});
 const response=await c.env.ASSETS.fetch(new Request(new URL("/",c.req.url),{method:"GET"}));
 const headers=new Headers(response.headers);headers.set("Cache-Control","no-store");
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
});
worker.notFound(c=>c.text("Not found",404,{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}));
export default worker;
