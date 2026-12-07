// Sandbox-only, operator-run connector. No production credentials or SmartSpend writes.
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createInterface} from 'node:readline/promises';

const ROOT='https://fiu-sandbox.setu.co/v2';
const MAX_BYTES=5*1024*1024,MAX_ROWS=10000;
const idPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const requireId=(id)=>{if(typeof id!=='string'||!idPattern.test(id))throw Error('Invalid provider ID');return id};
const text=(x,max=300)=>{if(typeof x!=='string'||!x.trim()||x.length>max||/[\x00-\x1f\x7f]/.test(x))throw Error('Invalid provider text');return x};
const date=(x)=>{if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x)||!Number.isFinite(Date.parse(x))||new Date(x).toISOString().slice(0,10)!==x)throw Error('Invalid date');return x};
const time=(x)=>{if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(x)||!Number.isFinite(Date.parse(x)))throw Error('Invalid provider timestamp');date(x.slice(0,10));return Date.parse(x)};
function bounds(from,to){
 date(from);date(to);if(from>to||Date.parse(to)-Date.parse(from)>92*86400000)throw Error('Use at most 93 calendar days');
 return {from:from+'T00:00:00.000Z',to:to+'T23:59:59.999Z'};
}
function rangeMatches(range,expected){return time(range?.from)===time(expected.from)&&time(range?.to)===time(expected.to)}
function checkedUrl(value,id){const u=new URL(value);if(u.origin!=='https://fiu-sandbox.setu.co'||u.username||u.password||u.pathname!=='/v2/consents/webview/'+id)throw Error('Unexpected sandbox consent URL');return u.href}
function checkConsent(c,id,range,now=Date.now()){
 if(requireId(c.id)!==id||!['ACTIVE','APPROVED'].includes(c.status))throw Error('Consent is not active');
 const d=c.detail;
 if(!d||!Array.isArray(d.fiTypes)||d.fiTypes.length!==1||d.fiTypes[0]!=='DEPOSIT'||!['ONETIME','ONE_TIME'].includes(d.fetchType)||!Array.isArray(d.consentTypes)||d.consentMode!=='STORE'||d.consentTypes.length!==2||!d.consentTypes.includes('TRANSACTIONS')||!d.consentTypes.includes('SUMMARY')||!rangeMatches(d.dataRange,range)||time(d.consentExpiry)<=now||time(d.consentStart)>now)throw Error('Consent scope not permitted: configure deposit, one-time, transactions/summary only, requested dates, active expiry');
 return true;
}
async function jsonBounded(r){
 if(!r.ok)throw Error('Setu sandbox request failed (HTTP '+r.status+')');
 const reader=r.body?.getReader();if(!reader)throw Error('Missing provider body');const chunks=[];let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>MAX_BYTES){await reader.cancel();throw Error('Provider response exceeds 5 MiB');}chunks.push(Buffer.from(value))}}finally{reader.releaseLock()}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw Error('Invalid provider JSON')}
}
export function makeSandboxClient({token,productId,request=fetch}){
 if(typeof token!=='string'||token.length<20||token.length>8192||/\s/.test(token)||typeof productId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(productId))throw Error('Sandbox bearer token and product instance ID required');
 async function call(method,path,body){
  return jsonBounded(await request(ROOT+path,{method,redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000),headers:{'Authorization':'Bearer '+token,'x-product-instance-id':productId,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})}));
 }
 let consent=null,session=null,range=null,sessionAttempted=false,revoked=false;
 return {
  async create({vua,from,to}){
   if(consent||revoked)throw Error('One consent per run');
   if(typeof vua!=='string'||!/^\d{10}@[A-Za-z0-9_-]{2,30}$/.test(vua))throw Error('Enter your authorized sandbox VUA (mobile@handle)');
   range=bounds(from,to);
   const c=await call('POST','/consents',{vua,dataRange:range,consentDuration:{unit:'DAY',value:'1'},context:[]});
   consent=requireId(c.id);if(c.status!=='PENDING')throw Error('Expected pending consent');return checkedUrl(c.url,consent);
  },
  async status(){if(!consent||revoked)throw Error('No active request');const c=await call('GET','/consents/'+consent+'?expanded=true');if(requireId(c.id)!==consent)throw Error('Consent mismatch');return c.status},
  async start(){
   if(!consent||sessionAttempted||revoked)throw Error('No consent or session already attempted');
   checkConsent(await call('GET','/consents/'+consent+'?expanded=true'),consent,range);
   sessionAttempted=true;const s=await call('POST','/sessions',{consentId:consent,dataRange:range,format:'json'});
   if(s.consentId!==consent||!rangeMatches(s.dataRange,range))throw Error('Data session mismatch');session=requireId(s.id);return s.status;
  },
  async fetchStatements(){
   if(!session||revoked)throw Error('No data session');
   checkConsent(await call('GET','/consents/'+consent+'?expanded=true'),consent,range);
   const s=await call('GET','/sessions/'+session);
   if(s.id!==session||s.consentId!==consent||!rangeMatches(s.dataRange,range))throw Error('Data session mismatch');
   if(s.status!=='COMPLETED')return {status:s.status,files:[]};
   return {status:s.status,files:statementFiles(s,range)};
  },
  async revoke(){if(!consent||revoked)throw Error('No revocable consent');const r=await call('POST','/consents/'+consent+'/revoke');if(r.status!=='REVOKED')throw Error('Revocation not confirmed');revoked=true;return r.status}
 };
}
const quote=x=>'"'+String(x).replaceAll('"','""')+'"';
function money(x){if(typeof x!=='string'||! /^(?:0|[1-9]\d{0,8})(?:\.\d{1,2})?$/.test(x))throw Error('Invalid INR amount');const [w,f='']=x.split('.');const n=BigInt(w)*100n+BigInt(f.padEnd(2,'0'));if(n<=0n||n>100000000000n)throw Error('Amount outside ledger limits');return w+'.'+f.padEnd(2,'0')}
const safeCell=x=>{const s=text(x);if(/^\s*[=+@-]/.test(s))throw Error('Unsafe provider narration or reference');return s};
export function statementFiles(payload,range){
 if(payload.status!=='COMPLETED'||payload.format!=='json'||!Array.isArray(payload.fips)||!payload.fips.length)throw Error('Complete JSON session required');
 const out=[],accounts=new Set();let rows=0;
 for(const f of payload.fips){
  if(!['setu-fip','setu-fip-2'].includes(String(f.fipID).toLowerCase())||!Array.isArray(f.accounts)||!f.accounts.length)throw Error('Only official synthetic Setu FIPs are supported');
  for(const a of f.accounts){
   const data=a?.data?.account;
   if(a.status!=='DELIVERED'||!data||data.type!=='deposit'||data.summary?.currency!=='INR'||data.linkedAccRef!==a.linkRefNumber||!Array.isArray(data.transactions?.transaction))throw Error('Incomplete or unsupported deposit account');
   const accountKey=createHash('sha256').update(String(f.fipID).toLowerCase()+'|'+text(a.linkRefNumber,128)).digest('hex').slice(0,20);
   if(accounts.has(accountKey))throw Error('Duplicate linked account');accounts.add(accountKey);
   const txids=new Set(),lines=[];
   for(const t of data.transactions.transaction){
    if(++rows>MAX_ROWS)throw Error('Statement row limit exceeded');
    const instant=time(t.transactionTimestamp);if(instant<time(range.from)||instant>time(range.to))throw Error('Transaction outside consent dates');
    const txn=safeCell(t.txnId);if(txids.has(txn))throw Error('Duplicate transaction ID');txids.add(txn);
    if(!['CREDIT','DEBIT'].includes(t.type))throw Error('Unsupported transaction direction');
    const amt=money(t.amount),signed=t.type==='DEBIT'?'-'+amt:amt;
    // Credits retain their signed amount; SmartSpend review decides their economic meaning.
    lines.push([date(t.transactionTimestamp.slice(0,10)),safeCell(t.narration),signed,txn,'Setu AA sandbox', 'INR'].map(quote).join(','));
   }
   if(!lines.length)continue;
   const csv=['Date,Description,Amount,Reference,Origin,Currency',...lines].join('\r\n');
   if(Buffer.byteLength(csv)>MAX_BYTES)throw Error('CSV source exceeds 5 MiB');
   out.push({name:'setu-sandbox-'+accountKey+'.csv',csv,rows:lines.length});
  }
 }
 if(!out.length)throw Error('No transactions delivered');return out;
}

async function main(){
 if(process.argv[2]!=='--sandbox-only'){console.log('Usage: node scripts/setu-bank-sandbox.mjs --sandbox-only');return}
 const token=process.env.SETU_SANDBOX_ACCESS_TOKEN,productId=process.env.SETU_SANDBOX_PRODUCT_ID;
 delete process.env.SETU_SANDBOX_ACCESS_TOKEN;delete process.env.SETU_SANDBOX_PRODUCT_ID;
 const client=makeSandboxClient({token,productId}),rl=createInterface({input:process.stdin,output:process.stdout});
 try{
  if(await rl.question('Type SYNTHETIC_ONLY to proceed with Setu test FIPs (no real accounts): ')!=='SYNTHETIC_ONLY')throw Error('Cancelled');
  const vua=await rl.question('Authorized sandbox VUA (mobile@handle): '),from=await rl.question('From (YYYY-MM-DD): '),to=await rl.question('To (YYYY-MM-DD): ');
  console.log('Approve or reject ONLY on Setu consent screen: '+await client.create({vua,from,to}));
  if(await rl.question('After approval, type CHECK to verify consent: ')!=='CHECK')throw Error('Cancelled');
  const status=await client.status();console.log('Consent: '+status);if(!['ACTIVE','APPROVED'].includes(status))throw Error('Consent not approved');
  if(await rl.question('Type FETCH to request the one-time synthetic statement: ')!=='FETCH')throw Error('Cancelled');
  console.log('Session: '+await client.start());
  let result;for(let i=0;i<12;i++){if(await rl.question('Type CHECK to fetch completed data or STOP to exit: ')!=='CHECK')break;result=await client.fetchStatements();console.log('Session: '+result.status);if(result.status==='COMPLETED')break}
  if(result?.status==='COMPLETED'){
   const folder=resolve('release','setu-sandbox-'+Date.now());await mkdir(folder,{recursive:false});
   for(const f of result.files)await writeFile(join(folder,f.name),f.csv,{encoding:'utf8',flag:'wx',mode:0o600});
   console.log('Synthetic CSV sources saved locally: '+folder+' ('+result.files.length+' account files). Import manually into SmartSpend and review.');
  }
  if(await rl.question('Type REVOKE to revoke this sandbox consent: ')==='REVOKE')console.log(await client.revoke());else console.log('Consent may remain active; manage or revoke it in the AA consent portal.');
 }finally{rl.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(e=>{console.error(e.message);process.exitCode=1});
