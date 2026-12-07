import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e}}});
const {suggest}=await import('../shared/classification.ts');
const {suggestMapping}=await import('../shared/mapping.ts');
const active=new Set(['food','travel','shopping','subscriptions','transfers','uncategorized']);
for(const [description,type,category,review] of [['SWIGGY ORDER','purchase','food',false],['UBER TRIP','purchase','travel',false],['AMAZON PAY','purchase','shopping',true],['NETFLIX SUBSCRIPTION','purchase','subscriptions',false],['INDIAN OIL','purchase','travel',false],['HDFC CREDIT CARD PAYMENT','card_payment','transfers',false]]){
 const s=suggest({description,type,account_id:'qa',account_type:'bank',payment_method:'unknown'},[],active);assert.equal(s.categoryId,category);assert.equal(s.review,review);console.log(JSON.stringify({description,type,category,review,pass:true}));
}
for(const [header,expected] of [[['Date','Description','Withdrawal','Deposit'],{date:0,description:1,debit:2,credit:3}],[['Transaction Date','Narration','Debit Amount','Credit Amount'],{date:0,description:1,debit:2,credit:3}],[['Txn Date','Particulars','Amount','Dr/Cr'],{date:0,description:1,amount:2,direction:3}],[['Booking Day','Memo','Signed Value'],{date:0,description:1,amount:2}]]){
 assert.deepEqual(suggestMapping(header),expected);console.log(JSON.stringify({header,pass:true}));
}
console.log('10/10 assignment example and layout checks passed.');