import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e}}});
const {default:app}=await import('../worker/index.ts');
const files=readdirSync('migrations').filter(n=>/^\d{4}_.*\.sql$/.test(n)).sort();
const make=()=>{const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');return db};
const adapter=db=>({prepare(q){const stmt=a=>({q,a,all:async()=>({results:db.prepare(q).all(...a)}),first:async()=>db.prepare(q).get(...a)??null,run:async()=>({meta:{changes:Number(db.prepare(q).run(...a).changes)}})});return {...stmt([]),bind:(...a)=>stmt(a.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x))}},async batch(ss){db.exec('BEGIN');try{const r=ss.map(({q,a})=>/^\s*(SELECT|WITH)\b/i.test(q)?{results:db.prepare(q).all(...a)}:{meta:{changes:Number(db.prepare(q).run(...a).changes)}});db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}});
const db=make();
for(const f of files)db.exec(readFileSync('migrations/'+f,'utf8'));
const ISS='https://smartspend-test.cloudflareaccess.com',ORIGIN='https://smartspend-test.example.com',AUD='a'.repeat(64);
const env={DB:adapter(db),APP_MODE:'access',ACCESS_ISSUER:ISS,ACCESS_AUDIENCE:AUD,ACCESS_ORIGIN:ORIGIN,ACCESS_ALLOWED_EMAILS:'reviewer-a@example.test,reviewer-b@example.test'};
const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk=await crypto.subtle.exportKey('jwk',keys.publicKey);
const oldFetch=globalThis.fetch;
let keyRequests=0;
globalThis.fetch=async (url,opts)=>{
 assert.equal(url,ISS+'/cdn-cgi/access/certs');assert.equal(opts.redirect,'error');keyRequests++;
 return Response.json({keys:[{...jwk,kid:'test-key',use:'sig',alg:'RS256'}]})
};
const now=Math.floor(Date.now()/1000),subA=randomUUID(),subB=randomUUID();
const claims={iss:ISS,aud:[AUD],iat:now-10,nbf:now-10,exp:now+300,type:'app',sub:subA,email:'reviewer-a@example.test'};
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
async function token(extra={},header={}){
 const data=b64({alg:'RS256',typ:'JWT',kid:'test-key',...header})+'.'+b64({...claims,...extra});
 const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(data));
 return data+'.'+Buffer.from(sig).toString('base64url')
}
const A=await token(),B=await token({sub:subB,email:'reviewer-b@example.test'}),tests=[];
async function req(path,{jwt=A,data,method=data===undefined?'GET':'POST',status=200,origin=ORIGIN,url=ORIGIN,headers={},bindings=env,binary=false}={}){
 const h=new Headers({'X-SmartSpend-Request':'1',...headers});
 if(jwt)h.set('Cf-Access-Jwt-Assertion',jwt);if(origin)h.set('Origin',origin);
 const init={method,headers:h};
 if(data!==undefined){if(data instanceof Uint8Array){init.body=data}else{h.set('Content-Type','application/json');init.body=JSON.stringify(data)}}
 const r=await app.request(url+'/api/v1'+path,init,bindings);assert.equal(r.status,status,path+' '+r.status+' '+(r.status!==status?await r.clone().text():''));
 assert.equal(r.headers.get('Cache-Control'),'no-store');
 if(binary)return new Uint8Array(await r.arrayBuffer());
 return r.json()
}
const mark=s=>{tests.push(s);console.log('PASS '+s)};
try{
 await req('/health/live',{jwt:'',status:401,headers:{'Cf-Access-Authenticated-User-Email':'reviewer-a@example.test','X-Workspace-Id':'local-demo'}});
 await req('/health/live',{jwt:A,status:403,bindings:{...env,APP_MODE:'locked'}});
 await req('/health/live',{jwt:A,status:403,url:'https://alternate.example.com'});
 await req('/health/live',{jwt:A,status:403,bindings:{...env,ACCESS_ALLOWED_EMAILS:''}});
 await req('/health/live',{jwt:A,status:403,bindings:{...env,ACCESS_ISSUER:'https://attacker.example.com'}});
 mark('locked/default/alternate origin/missing config/spoofed identity');
 for(const [name,extra,header] of [
 ['expired',{exp:now-1},{}],['future nbf',{nbf:now+30},{}],['future issued',{iat:now+90},{}],['wrong issuer',{iss:'https://evil.cloudflareaccess.com'},{}],['wrong audience',{aud:['b'.repeat(64)]},{}],['org token',{type:'org'},{}],['service token',{sub:''},{}],['unlisted email',{email:'unknown@example.test'},{}],['oversized lifetime',{exp:now+90000},{}],['none alg',{}, {alg:'none'}],['HS256',{}, {alg:'HS256'}],['remote key injection',{}, {jku:'https://evil.example.com'}],['unknown key',{}, {kid:'missing'}]
 ]){await req('/health/live',{jwt:await token(extra,header),status:401});mark(name)}
 const [h,p,s]=A.split('.');await req('/health/live',{jwt:h+'.'+p+'.'+(s[0]==='A'?'B':'A')+s.slice(1),status:401});mark('invalid signature');
 assert.equal((await req('/health/ready')).mode,'access');assert.equal((await req('/health/ready',{jwt:B})).mode,'access');
 const wsA='access-'+createHash('sha256').update(ISS+'\n'+subA).digest('hex'),wsB='access-'+createHash('sha256').update(ISS+'\n'+subB).digest('hex');
 assert.equal(db.prepare("SELECT count(*) n FROM workspaces WHERE id GLOB 'access-*'").get().n,2);
 assert.equal(db.prepare('SELECT count(*) n FROM categories WHERE workspace_id=?').get(wsA).n,15);
 assert.equal(db.prepare('SELECT count(*) n FROM categories WHERE workspace_id=?').get(wsB).n,15);
 await req('/health/ready',{jwt:await token({sub:randomUUID()}),status:503});
 assert.equal(keyRequests,1);mark('verified token, isolated workspace defaults, cap, bounded JWKS cache');
 const accountId=randomUUID(),accountData={id:accountId,name:'Private A',institution:'Synthetic',type:'bank',currency:'INR',ownerConfirmed:true};
 await req('/ledger/accounts',{data:accountData,origin:'',status:403});
 await req('/ledger/accounts',{data:accountData,origin:'https://evil.example.com',status:403});
 await req('/ledger/accounts',{data:accountData,headers:{'X-SmartSpend-Request':'0'},status:403});
 assert.equal(db.prepare('SELECT count(*) n FROM accounts').get().n,0);mark('mutation requires exact origin and CSRF header');
 await req('/ledger/accounts',{data:accountData,status:201});
 assert.equal((await req('/ledger/accounts',{jwt:B,headers:{'X-Workspace-Id':wsA}})).accounts.length,0);
 await req('/ledger/accounts',{jwt:B,data:{...accountData,name:'Private B'},status:201});
 assert.equal((await req('/ledger/accounts')).accounts[0].name,'Private A');
 assert.equal((await req('/ledger/accounts',{jwt:B})).accounts[0].name,'Private B');
 mark('same account ID isolated and forged workspace header ignored');
 const bytes=new TextEncoder().encode('Date,Description,Amount\n2026-11-01,Private source,-120.00'),sha256=createHash('sha256').update(bytes).digest('hex');
 const docData={filename:'private.csv',size:bytes.length,format:'csv',sha256};
 const a=await req('/documents',{data:docData,status:201}),doc=a.document.id,path='/documents/'+doc;
 await req(path+'/chunks/0',{method:'PUT',data:bytes,status:201});
 await req(path+'/finalize',{method:'POST'});
 await req(path+'/staging',{data:[{locator:{kind:'csv',record:1,offset:0,end:23},cells:['Date','Description','Amount'],issues:[]},{locator:{kind:'csv',record:2,offset:24,end:bytes.length},cells:['2026-11-01','Private source','-120.00'],issues:[]}]});
 await req(path+'/staging/complete',{data:{count:2}});
 const preview=await req(path+'/preview'),raw=preview.rows[1].id;
 await req('/ledger'+path+'/mapping',{data:{revision:preview.document.revision,config:{accountId,headerId:preview.rows[0].id,date:0,description:1,mode:'signed',amount:2,dateOrder:'ISO',grouping:'none',signedConvention:'outflow-negative',order:'oldest-first'}},status:201});
 await req('/ledger'+path+'/normalize',{data:{version:1}});await req('/ledger'+path+'/normalize',{data:{version:1}});
 assert.equal((await req('/review/queue')).rows.length,1);
 assert.equal((await req('/review/queue',{jwt:B})).rows.length,0);
 const t=await req('/ledger'+path+'/approve',{data:{version:1,rawId:raw,type:'purchase',reason:'Verified source'},status:201}),tid=t.transactionId;
 assert.equal((await req(path+'/chunks/0',{binary:true})).length,bytes.length);
 await req(path,{jwt:B,status:404});await req(path+'/chunks',{jwt:B,status:404});await req(path+'/chunks/0',{jwt:B,status:404});await req(path+'/preview',{jwt:B,status:404});await req(path+'/finalize',{jwt:B,method:'POST',status:404});
 await req('/ledger'+path+'/normalized',{jwt:B,status:409});await req('/review/transactions/'+tid,{jwt:B,status:404});
 assert.equal((await req('/reconciliation/transactions/'+tid+'/evidence',{jwt:B})).sources.length,0);
 assert.equal((await req('/ledger/transactions',{jwt:B})).transactions.length,0);
 assert.equal((await req('/classification/preview',{jwt:B})).rows.length,0);
 assert.equal((await req('/analytics/summary',{jwt:B})).summary.count,0);
 assert.equal((await req('/analytics/transactions',{jwt:B})).rows.length,0);
 assert.equal((await req('/analytics/summary')).summary.netExpense,'120.00');
 const local=await req('/analytics/summary',{jwt:'',origin:'',url:'http://localhost',bindings:{DB:env.DB,APP_MODE:'local'}});assert.equal(local.summary.count,0);
 mark('document/chunk/preview/normalized/transaction/evidence/classification/analytics/review isolation');
 const cat=randomUUID();await req('/classification/categories',{data:{id:cat,name:'Private Category'},status:201});
 assert.equal((await req('/classification/settings',{jwt:B})).categories.some(c=>c.id===cat),false);
 assert.equal(db.prepare('SELECT actor FROM audit_events WHERE workspace_id=? AND entity_id=?').get(wsA,cat).actor,wsA);
 await req('/review/transactions/'+tid+'/correct',{jwt:B,data:{id:randomUUID(),revision:1,date:'2026-11-01',description:'attempted foreign edit',amount:'-12',type:'purchase',paymentMethod:'UPI',reason:'cross-workspace test'},status:404});
 const dup=await req('/documents',{jwt:B,data:docData,status:201});assert.notEqual(dup.document.id,doc);
 assert.equal((await req('/documents')).documents.length,1);
 assert.equal((await req('/documents',{jwt:B})).documents.length,1);
 mark('cross-workspace writes blocked, audit actor scoped, independent duplicate hash');
 assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
 assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 mark('database integrity');
 console.log(JSON.stringify({checksPassed:tests.length,keyRequests,scope:'Real RSA signatures, mocked trusted JWKS transport, actual Hono API and isolated SQLite D1 adapter; no live Access/Cloudflare deployment'},null,2));
}finally{globalThis.fetch=oldFetch;db.close()}
