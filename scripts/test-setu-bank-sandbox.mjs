import test from 'node:test';
import assert from 'node:assert/strict';
import {makeSandboxClient,statementFiles} from './setu-bank-sandbox.mjs';
const cid='00000000-0000-4000-8000-000000000001',sid='00000000-0000-4000-8000-000000000002',range={from:'2025-01-02T00:00:00.000Z',to:'2025-01-04T23:59:59.999Z'};
const data=()=>({id:sid,consentId:cid,dataRange:range,status:'COMPLETED',format:'json',fips:[{fipID:'Setu-FIP',accounts:[{status:'DELIVERED',linkRefNumber:'sandbox-ref-1',data:{account:{type:'deposit',linkedAccRef:'sandbox-ref-1',summary:{currency:'INR'},profile:{private:'DO NOT EXPORT'},transactions:{transaction:[{transactionTimestamp:'2025-01-02T10:00:00Z',type:'DEBIT',amount:'12.30',narration:'Fixture, "coffee"',txnId:'sandbox-txn-a'},{transactionTimestamp:'2025-01-03T10:00:00Z',type:'CREDIT',amount:'42',narration:'Fixture credit',txnId:'sandbox-txn-b'}]}}}}]}]});
function setup(overrides={}){
 const calls=[],consent={id:cid,status:'ACTIVE',detail:{fiTypes:['DEPOSIT'],fetchType:'ONETIME',consentMode:'STORE',consentTypes:['TRANSACTIONS','SUMMARY'],dataRange:range,consentStart:'2025-01-01T00:00:00Z',consentExpiry:'2099-01-01T00:00:00Z'}};
 const client=makeSandboxClient({token:'test-token-not-a-real-credential',productId:'fixture',request:async(url,options)=>{
  assert.equal(new URL(url).origin,'https://fiu-sandbox.setu.co');assert.equal(options.redirect,'error');assert.equal(options.credentials,'omit');assert.equal(options.headers['x-product-instance-id'],'fixture');assert.ok(options.headers.Authorization.startsWith('Bearer '));
  const path=new URL(url).pathname;calls.push({method:options.method,path,body:options.body?JSON.parse(options.body):null});
  let response;
  if(path==='/v2/consents')response={id:cid,status:'PENDING',url:'https://fiu-sandbox.setu.co/v2/consents/webview/'+cid,...overrides.created};
  else if(path==='/v2/consents/'+cid)response={...consent,...overrides.consent};
  else if(path==='/v2/sessions')response={id:sid,status:'PENDING',consentId:cid,dataRange:range,...overrides.session};
  else if(path==='/v2/sessions/'+sid)response={...data(),...overrides.fetch};
  else if(path==='/v2/consents/'+cid+'/revoke')response={status:'REVOKED'};
  else assert.fail('unexpected endpoint');
  return new Response(JSON.stringify(response),{status:200});
 }});
 return {client,calls,consent};
}
const begin=c=>c.create({vua:'9999999999@setu',from:'2025-01-02',to:'2025-01-04'});
test('consent, active scope check, session, separate reviewed CSV and revoke',async()=>{
 const {client,calls}=setup();assert.match(await begin(client),/^https:\/\/fiu-sandbox\.setu\.co/);assert.equal(await client.status(),'ACTIVE');
 assert.equal(await client.start(),'PENDING');const result=await client.fetchStatements();assert.equal(result.status,'COMPLETED');assert.equal(result.files.length,1);
 const {csv,name,rows}=result.files[0];assert.equal(rows,2);assert.match(name,/^setu-sandbox-[a-f0-9]{20}\.csv$/);assert.match(csv,/"-12\.30"/);assert.match(csv,/"42\.00"/);assert.match(csv,/Fixture, ""coffee""/);assert.ok(!csv.includes('DO NOT EXPORT'));assert.ok(!csv.includes('sandbox-ref-1'));
 assert.equal(await client.revoke(),'REVOKED');await assert.rejects(client.fetchStatements(),/No data session/);assert.equal(calls.filter(x=>x.path==='/v2/sessions').length,1);
});
test('never starts a session without approved, correctly scoped consent',async()=>{
 for(const patch of [{status:'PENDING'},{status:'REVOKED'},{detail:{...setup().consent.detail,fetchType:'PERIODIC'}},{detail:{...setup().consent.detail,consentMode:'VIEW'}},{detail:{...setup().consent.detail,consentTypes:['PROFILE','TRANSACTIONS']}},{detail:{...setup().consent.detail,consentExpiry:'2020-01-01T00:00:00Z'}}]){
  const {client,calls}=setup({consent:patch});await begin(client);await assert.rejects(client.start());assert.equal(calls.filter(x=>x.path==='/v2/sessions').length,0);
 }
});
test('fails closed on redirect to any non-sandbox origin and malformed range',async()=>{
 const {client,calls}=setup({created:{url:'https://fiu.setu.co/v2/consents/webview/'+cid}});await assert.rejects(begin(client),/Unexpected sandbox/);assert.equal(calls.length,1);
 const b=setup();await assert.rejects(b.client.create({vua:'9999999999@setu',from:'2025-02-31',to:'2025-03-01'}));assert.equal(b.calls.length,0);
});
test('does not emit partial data or accept session/consent mismatch',async()=>{
 for(const patch of [{status:'PARTIAL'},{status:'PENDING'}]){const {client}=setup({fetch:patch});await begin(client);await client.start();assert.deepEqual((await client.fetchStatements()).files,[])}
 const a=setup({session:{consentId:sid}});await begin(a.client);await assert.rejects(a.client.start(),/session mismatch/);await assert.rejects(a.client.start(),/already attempted/);
 const b=setup({fetch:{id:cid}});await begin(b.client);await b.client.start();await assert.rejects(b.client.fetchStatements(),/session mismatch/);
});
test('rejects real/unknown FIPs, invalid currency, duplicates, and out-of-range transactions',()=>{
 for(const change of [p=>p.fips[0].fipID='REAL-BANK',p=>p.fips[0].accounts[0].data.account.summary.currency='USD',p=>p.fips[0].accounts[0].data.account.transactions.transaction[1].txnId='sandbox-txn-a',p=>p.fips[0].accounts[0].data.account.transactions.transaction[0].transactionTimestamp='2024-01-01T00:00:00Z',p=>p.fips[0].accounts[0].data.account.transactions.transaction[0].narration='=HYPERLINK("x")',p=>p.fips[0].accounts[0].data.account.transactions.transaction[0].amount='0.001',p=>p.fips[0].accounts[0].status='FAILED']){
  const p=data();change(p);assert.throws(()=>statementFiles(p,range));
 }
});
test('unconfigured connector does not contact provider',()=>{assert.throws(()=>makeSandboxClient({}),/required/)});
