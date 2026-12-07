// Native Cloudflare Workers Builds only. Local default stays locked and uses a placeholder D1.
// No runtime secrets, migrations, database writes, or new cloud resources in the release command.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
const NAME='smartspend-qa-261206';
const ORIGIN='https://smartspend-qa-261206.kumaraaditya324.workers.dev';
const DB='f7ff2da9-c870-4ef7-aba9-403d00103014';
const DB_NAME='smartspend-auth-production-261207-db';
const AUTH='https://hwiwfeeuvbogkvvdzfrg.supabase.co';
const PLACEHOLDER='00000000-0000-0000-0000-000000000000';
// Changing migrations requires explicit, separately reviewed schema deployment and updating this gate.
const MIGRATION_TREE='a276c24c29551bece904709ad1af57f246efe86b';
const mode=process.argv[2];
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
function checkRoot(c){
 assert.equal(c.name,NAME);assert.equal(c.workers_dev,false);assert.equal(c.preview_urls,false);
 assert.equal(c.vars.APP_MODE,'locked');
 assert.equal(c.d1_databases.length,1);assert.equal(c.d1_databases[0].binding,'DB');
 assert.equal(c.d1_databases[0].database_id,PLACEHOLDER);
}
function checkSchema(){
 assert.equal(git('rev-parse','HEAD:migrations'),MIGRATION_TREE,'Migrations changed: review and apply separately before updating gate');
 assert.equal(git('status','--porcelain','--untracked-files=all','--','migrations'),'','Uncommitted migration changes');
}
function guardCI(){
 assert.equal(process.env.WORKERS_CI,'1','Use native Workers Builds, not a local deployment');
 assert.equal(process.env.WORKERS_CI_BRANCH,'main','Only main can deploy production');
 assert.match(process.env.WORKERS_CI_COMMIT_SHA??'',/^[a-f0-9]{40}$/);
 assert.equal(git('rev-parse','HEAD'),process.env.WORKERS_CI_COMMIT_SHA,'Unexpected build revision');
 assert.equal(process.platform,'linux','Cloud build expected');
 checkRoot(JSON.parse(readFileSync('wrangler.jsonc','utf8')));checkSchema();
}
function checkBootstrap(status,j){
 assert.equal(status,401,'Expected anonymous production readiness denial');
 assert.equal(j.mode,'supabase');assert.equal(j.code,'AUTH_REQUIRED');
 assert.equal(j.auth?.url,AUTH);
 assert.match(j.auth?.key??'',/^sb_publishable_[A-Za-z0-9_-]{20,100}$/);
 return j.auth;
}
function productionConfig(c,auth){
 checkRoot(c);
 assert.equal(c.no_bundle,true,'Expected Vite prebuilt Worker');
 assert.equal(c.main,'index.js');assert.equal(c.assets?.directory,'../client');
 assert.deepEqual(c.assets.run_worker_first,['/api/*','/auth/callback']);
 assert.equal(c.assets.not_found_handling,'none');assert.equal(c.assets.binding,'ASSETS');
 return {...c,workers_dev:true,preview_urls:false,
 vars:{APP_MODE:'supabase',AI_ENABLED:'false',FX_ENABLED:'false',IFSC_ENABLED:'false',AUTH_ORIGIN:ORIGIN,SUPABASE_URL:auth.url,SUPABASE_PUBLISHABLE_KEY:auth.key},
 d1_databases:[{binding:'DB',database_id:DB,database_name:DB_NAME,migrations_dir:'../../migrations',remote:false}]};
}
function checkBinding(version){
 const bindings=version.resources?.bindings??[];
 const db=bindings.filter(b=>b.name==='DB');
 assert.equal(db.length,1,'Missing or duplicate DB binding');assert.equal(db[0].id,DB,'Refusing unexpected live database');
}
async function bootstrap(){
 const r=await fetch(ORIGIN+'/api/v1/health/ready',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
 return checkBootstrap(r.status,await r.json());
}
async function verifyStaticAssets(clientDir){
 const request=(url,method='GET')=>fetch(url,{method,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 for(const route of ['/','/auth/callback?flow=recovery']){
  const r=await request(ORIGIN+route);assert.equal(r.status,200);assert.match(r.headers.get('content-type')??'',/text\/html/);
  assert.match(r.headers.get('cache-control')??'',/no-cache|no-store|max-age=0/);
  const html=await r.text();assert.match(html,/<div id="root"/);assert.match(html,/<script[^>]+type="module"/);
 }
 const missing=await request(ORIGIN+'/assets/__smartspend_missing_asset_probe__.js');
 assert.equal(missing.status,404,'Missing JavaScript must not fall back to HTML');
 assert.doesNotMatch(missing.headers.get('content-type')??'',/text\/html/);
 const files=readdirSync(path.join(clientDir,'assets')).filter(name=>/\.(?:js|mjs|css)$/.test(name));
 assert.ok(files.some(name=>/^pdf[-.]/.test(name)),'PDF module absent from build');
 assert.ok(files.some(name=>/^tabular\.worker[-.]/.test(name)),'Tabular worker absent from build');
 for(const name of files){
  const r=await request(ORIGIN+'/assets/'+encodeURIComponent(name),'HEAD');
  assert.equal(r.status,200,'Missing deployed asset: '+name);
  assert.match(r.headers.get('content-type')??'',name.endsWith('.css')?/text\/css/:/(?:java|ecma)script/,'Incorrect MIME: '+name);
 }
 console.log('Production shell, OAuth callback, missing-asset 404 and '+files.length+' JavaScript/CSS assets verified.');
}
const npm=(...args)=>execFileSync('npm',args,{stdio:'inherit',env:{...process.env,CI:'true',WRANGLER_SEND_METRICS:'false'}});
const wranglerPath=path.resolve('node_modules/wrangler/bin/wrangler.js');
function wranglerJson(...args){
 // Do not print raw version settings or credentials.
 return JSON.parse(execFileSync(process.execPath,[wranglerPath,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe'],env:{...process.env,CI:'true',WRANGLER_SEND_METRICS:'false'}}));
}
function checkLiveBinding(){
 const deployments=wranglerJson('deployments','list','--name',NAME,'--json');
 const latest=deployments.sort((a,b)=>String(a.created_on).localeCompare(String(b.created_on))).at(-1);
 assert.equal(latest?.versions?.length,1,'Unexpected split deployment; manual review required');
 assert.equal(latest.versions[0].percentage,100,'Expected single active version');
 const id=latest.versions[0].version_id;assert.match(id,/^[a-f0-9-]{36}$/);
 checkBinding(wranglerJson('versions','view',id,'--name',NAME,'--json'));
 return id;
}
if(mode==='check'){
 const root=JSON.parse(readFileSync('wrangler.jsonc','utf8'));checkRoot(root);checkSchema();
 const stub={...root,main:'index.js',no_bundle:true,assets:{...root.assets,directory:'../client'}};
 const auth=checkBootstrap(401,{mode:'supabase',code:'AUTH_REQUIRED',auth:{url:AUTH,key:'sb_publishable_'+ 'a'.repeat(30)}});
 const c=productionConfig(stub,auth);
 assert.equal(c.d1_databases[0].database_id,DB);assert.equal(c.vars.APP_MODE,'supabase');assert.equal(c.preview_urls,false);
 assert.equal(stub.vars.APP_MODE,'locked');assert.equal(stub.d1_databases[0].database_id,PLACEHOLDER);
 checkBinding({resources:{bindings:[{name:'DB',id:DB}]}});
 for(const bad of [
 ()=>checkRoot({...root,name:'different'}),
 ()=>checkRoot({...root,vars:{APP_MODE:'demo'}}),
 ()=>checkRoot({...root,d1_databases:[{binding:'DB',database_id:DB}]}),
 ()=>checkBootstrap(200,{mode:'demo'}),
 ()=>checkBootstrap(401,{mode:'supabase',code:'AUTH_REQUIRED',auth:{url:'https://evil.example',key:auth.key}}),
 ()=>checkBinding({resources:{bindings:[{name:'DB',id:PLACEHOLDER}]}}),
 ()=>productionConfig({...stub,no_bundle:false},auth)
 ])assert.throws(bad);
 console.log('PASS: locked root, migration snapshot, production config, seven rejection cases; no build/deploy.');
}else if(mode==='build'){
 guardCI();
 npm('test');npm('run','test:db');
 execFileSync(process.execPath,['scripts/test-supabase-auth.mjs'],{stdio:'inherit'});
 npm('run','build');
 console.log('Cloud build and test gates passed');
}else if(mode==='deploy'){
 guardCI();
 const configs=readdirSync('dist',{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>path.join('dist',e.name,'wrangler.json')).filter(existsSync);
 assert.equal(configs.length,1,'Expected exactly one Vite generated Worker config');
 const generated=configs[0],raw=JSON.parse(readFileSync(generated,'utf8'));
 const before=checkLiveBinding();
 const auth=await bootstrap(),c=productionConfig(raw,auth);
 const dir=path.dirname(generated);
 assert.ok(existsSync(path.join(dir,c.main)));assert.ok(existsSync(path.resolve(dir,c.assets.directory,'index.html')));
 const output=path.join(dir,'wrangler.auth-production.json');
 writeFileSync(output,JSON.stringify(c,null,2)+'\n',{flag:'wx'});
 assert.equal(checkLiveBinding(),before,'Production changed during preflight; retry from fresh build');
 execFileSync(process.execPath,[wranglerPath,'deploy','--config',output],{stdio:'inherit',env:{...process.env,CI:'true',WRANGLER_SEND_METRICS:'false'}});
 checkLiveBinding();await bootstrap();await verifyStaticAssets(path.resolve(dir,c.assets.directory));
 console.log('Production binding and anonymous auth denial verified after deploy');
}else throw Error('Use check, build, or deploy');
