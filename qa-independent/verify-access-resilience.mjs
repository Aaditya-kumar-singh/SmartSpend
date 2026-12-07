import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e}}});
const {accessConfig,verifyAccess}=await import('../worker/auth.ts');
const {default:app}=await import('../worker/index.ts');
const cfg=JSON.parse(readFileSync('wrangler.jsonc','utf8'));
const origin='https://qa.example.test',issuer='https://qa-rotation.cloudflareaccess.com',aud='a'.repeat(64),email='qa@example.test';
let dbCalls=0;
const env={APP_MODE:'access',ACCESS_ISSUER:issuer,ACCESS_AUDIENCE:aud,ACCESS_ORIGIN:origin,ACCESS_ALLOWED_EMAILS:email,DB:{prepare(){dbCalls++;throw Error('Unexpected DB access')}}};
const config=accessConfig(env),checks=[];
assert.ok(config);
async function test(name,fn){try{await fn();checks.push({name,status:'PASS'})}catch(e){checks.push({name,status:'FAIL',detail:e.message})}}
const generate=()=>crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const a=await generate(),b=await generate(),pub=async(k,kid)=>({...await crypto.subtle.exportKey('jwk',k.publicKey),kid,use:'sig',alg:'RS256'});
const ka=await pub(a,'old-key'),kb=await pub(b,'new-key');
const realFetch=globalThis.fetch,realNow=Date.now;let clock=realNow(),fetches=0,mode='ok',keys=[ka];
Date.now=()=>clock;
globalThis.fetch=async(url,opts)=>{assert.equal(url,issuer+'/cdn-cgi/access/certs');assert.equal(opts.redirect,'error');fetches++;if(mode==='outage')throw Error('Synthetic key-service outage');if(mode==='oversize')return new Response(' '.repeat(65537));return Response.json({keys})};
const sub=randomUUID(),b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
async function sign(k,kid,extra={},headers={}){const now=Math.floor(clock/1000),payload={iss:issuer,aud:[aud],iat:now-1,nbf:now-1,exp:now+600,type:'app',sub,email,...extra};const data=b64({alg:'RS256',typ:'JWT',kid,...headers})+'.'+b64(payload);return data+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',k.privateKey,new TextEncoder().encode(data))).toString('base64url')}
try{
await test('checked-in deployment stays locked',()=>{assert.equal(cfg.vars.APP_MODE,'locked');assert.equal(cfg.workers_dev,false);assert.equal(cfg.preview_urls,false);assert.equal(cfg.d1_databases[0].remote,false);assert.ok(cfg.assets.run_worker_first.includes('/api/*'))});
await test('missing token and wrong origin rejected before database',async()=>{for(const path of ['/documents','/analytics/summary','/review/queue','/classification/settings','/reconciliation/history','/ledger/accounts']){const r=await app.request(origin+'/api/v1'+path,{},env);assert.equal(r.status,401);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal(r.headers.get('X-Frame-Options'),'DENY')}const r=await app.request('https://other.example.test/api/v1/documents',{},env);assert.equal(r.status,403);assert.equal(dbCalls,0)});
let identity;
await test('concurrent cold start shares signing-key request',async()=>{const t=await sign(a,'old-key');const before=fetches,ids=await Promise.all(Array.from({length:8},()=>verifyAccess(t,config)));assert.ok(ids[0]);assert.equal(new Set(ids).size,1);assert.equal(fetches-before,1);identity=ids[0]});
await test('invalid signature with legitimate key ID rejected',async()=>assert.equal(await verifyAccess(await sign(b,'old-key'),config),null));
await test('key rotation and previous key overlap',async()=>{clock+=61000;keys=[ka,kb];assert.equal(await verifyAccess(await sign(b,'new-key'),config),identity);assert.equal(await verifyAccess(await sign(a,'old-key'),config),identity)});
await test('fresh cache still works during provider outage',async()=>{mode='outage';const n=fetches;assert.equal(await verifyAccess(await sign(b,'new-key'),config),identity);assert.equal(fetches,n)});
await test('expired key cache fails closed during outage',async()=>{clock+=301000;assert.equal(await verifyAccess(await sign(b,'new-key'),config),null)});
await test('key service failure retry behavior bounded across sequential requests',async()=>{const t=await sign(b,'new-key'),n=fetches;for(let i=0;i<5;i++)assert.equal(await verifyAccess(t,config),null);const count=fetches-n;assert.ok(count<=1,'Five sequential rejected requests triggered '+count+' JWKS fetch attempts; no failure cooldown')});
await test('oversized signing key response rejected',async()=>{mode='oversize';assert.equal(await verifyAccess(await sign(b,'new-key'),config),null)});
await test('duplicate key IDs rejected',async()=>{mode='ok';keys=[kb,kb];assert.equal(await verifyAccess(await sign(b,'new-key'),config),null)});
await test('recovery and retired key rejected after refresh',async()=>{keys=[kb];assert.equal(await verifyAccess(await sign(b,'new-key'),config),identity);assert.equal(await verifyAccess(await sign(a,'old-key'),config),null)});
await test('expired token rejected without key fetch',async()=>{const n=fetches;assert.equal(await verifyAccess(await sign(b,'new-key',{exp:Math.floor(clock/1000)-1}),config),null);assert.equal(fetches,n)});
await test('missing mutation origin fails before provisioning',async()=>{const t=await sign(b,'new-key');const r=await app.request(origin+'/api/v1/ledger/accounts',{method:'POST',headers:{'Cf-Access-Jwt-Assertion':t,'X-SmartSpend-Request':'1','Content-Type':'application/json'},body:'{}'},env);assert.equal(r.status,403);assert.equal(dbCalls,0)});
console.log(JSON.stringify({checks,pass:checks.filter(c=>c.status==='PASS').length,total:checks.length,simulatedKeyFetches:fetches,dbCalls,scope:'Synthetic tokens and mocked signing-key service; no cloud request or real DB'},null,2));if(checks.some(c=>c.status==='FAIL'))process.exitCode=1;
}finally{globalThis.fetch=realFetch;Date.now=realNow}
