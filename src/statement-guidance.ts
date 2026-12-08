import {normalizeRow,sourceMoney,type MappingConfig,type VersionedAccount,type approvalTypeSchema} from "../shared/normalization";
import type {RawRow} from "../shared/ingestion";
import {parseMinor} from "../shared/money";
import type {z} from "zod";
type EconomicType=z.infer<typeof approvalTypeSchema>;
const label=(s:string)=>s.trim().toLowerCase().replace(/[:.]$/,"").replace(/\s+/g," ");
const openingNames=["opening balance","beginning balance","balance brought forward","previous balance"];
const closingNames=["closing balance","ending balance","balance carried forward"];
export function suggestStatementSettings(rows:RawRow[],header:RawRow,config:MappingConfig,account:VersionedAccount){
 const start=rows.indexOf(header),before=rows.slice(0,Math.max(0,start)),opening=new Set<string>(),closing=new Set<string>();
 function add(target:Set<string>,value:string|undefined){if(!value)return;try{target.add(sourceMoney(value,account.currency,config.grouping).toString())}catch{}}
 const values=new Map<string,string>();
 function remember(target:Set<string>,value:string|undefined){if(!value)return;try{const n=sourceMoney(value,account.currency,config.grouping).toString();values.set(n,value.trim());add(target,value)}catch{}}
 for(let i=0;i<before.length;i++){
  const row=before[i]!,next=before[i+1];
  // Only explicit source labels, never derive a reported balance from transaction totals.
  if(row.issues.some(s=>!s.startsWith("First source column:")))continue;
  row.cells.forEach((cell,j)=>{
   const l=label(cell),target=openingNames.includes(l)?opening:closingNames.includes(l)?closing:null;
   if(target){
    if(next&&next.cells.length===row.cells.length&&!next.issues.length)remember(target,next.cells[j]);
    remember(target,row.cells[j+1]);return;
   }
   const match=/^(.+?)(?:\s*:\s*|\s+)(-?[\d,.]+)$/.exec(cell.trim());
   if(match){const key=label(match[1]!);if(openingNames.includes(key))remember(opening,match[2]);if(closingNames.includes(key))remember(closing,match[2])}
  });
 }
 const parsed=rows.slice(start+1).map(r=>normalizeRow(r,header,config,account.currency)).filter(r=>r.disposition==="candidate");
 const dates=parsed.map(r=>r.date!);let up=false,down=false;
 for(let i=1;i<dates.length;i++){if(dates[i]!>dates[i-1]!)up=true;if(dates[i]!<dates[i-1]!)down=true}
 const order=up&&!down?"oldest-first" as const:down&&!up?"newest-first" as const:undefined;
 let accountHint:string|undefined;
 // Compare observed consecutive balances only if every sample transaction parsed and ordering is unambiguous.
 if(order&&config.balance!==undefined&&parsed.length>=2&&rows.slice(start+1).every(r=>normalizeRow(r,header,config,account.currency).disposition!=="invalid")&&parsed.every(r=>r.balance!==undefined)){
  const chronological=order==="oldest-first"?parsed:[...parsed].reverse();
  let bank=0,card=0;
  for(let i=1;i<chronological.length;i++){const current=chronological[i]!,previous=chronological[i-1]!,delta=parseMinor(current.balance!,account.currency)-parseMinor(previous.balance!,account.currency),amount=parseMinor(current.amount!,account.currency);if(delta!==amount)bank++;if(delta!==-amount)card++}
  if(account.type==="card"&&bank===0&&card>0)accountHint="These sample balances behave like a bank asset, but the selected account is a credit card. Check the original and choose the correct account.";
  if(account.type!=="card"&&card===0&&bank>0)accountHint="These sample balances behave like a credit card liability. Verify the statement and account type.";
 }
 return {opening:opening.size===1&&closing.size===1?values.get([...opening][0]!):undefined,closing:opening.size===1&&closing.size===1?values.get([...closing][0]!):undefined,order,sampleCount:dates.length,accountHint};
}
export function suggestEconomicType(description:string|null,amount:string|null):{type:EconomicType;note:string}|null{
 if(!description||!amount||! /^-?\d+(?:\.\d+)?$/.test(amount)||Number(amount)===0)return null;
 const d=description.toLowerCase(),out=amount.startsWith("-");
 if(/\b(reversal|reversed|chargeback|failed|transfer|repayment|card payment|settlement|gateway|cash deposit)\b/.test(d))return null;
 if(!out&&/\b(salary|payroll|wages)\b/.test(d))return {type:"income",note:"Salary/payroll wording"};
 if(!out&&/\b(refund|returned purchase)\b/.test(d))return {type:"purchase_refund",note:"Refund wording; verify the original purchase"};
 if(out&&/\b(atm|cash withdrawal)\b/.test(d))return {type:"cash_withdrawal",note:"Cash withdrawal wording"};
 if(out&&/\b(bank fee|service charge|annual fee)\b/.test(d))return {type:"fee",note:"Bank fee wording"};
 if(out&&/\b(rent|grocery|groceries|shopping|electricity|utility|utilities|fuel|restaurant|recharge|purchase|supermarket|merchant)\b/.test(d))return {type:"purchase",note:"Expense wording"};
 return null;
}
export function reversalHint(description:string|null){return /\b(reversal|reversed|chargeback|failed)\b/i.test(description??"")}
