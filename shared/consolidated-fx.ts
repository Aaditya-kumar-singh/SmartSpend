import {fxPreview,type FxRow} from "./fx-preview";
import {currencyExponent,formatMinor,parseMinor} from "./money";
import {csvCell} from "./export";
export type ConsolidatedPart={currency:string;rows:FxRow[];rates:Map<string,string>};
function aggregateMinor(amount:string,currency:string){
 const e=currencyExponent(currency),negative=amount.startsWith("-"),[whole,fraction=""]=(negative?amount.slice(1):amount).split(".");
 return (negative?-1n:1n)*BigInt(whole!+fraction.padEnd(e,"0"));
}
export function consolidate(parts:ConsolidatedPart[],target:string){
 const currencies=new Set<string>(),ids=new Set<string>();let expenses=0n,income=0n;
 const missing:{currency:string;date:string}[]=[],details:{currency:string;date:string;rate:string;count:number;expense:string;income:string}[]=[],breakdown:{currency:string;count:number;expense:string;income:string}[]=[];
 for(const part of parts){
  if(currencies.has(part.currency))throw Error("Duplicate currency snapshot");currencies.add(part.currency);
  for(const row of part.rows){if(ids.has(row.id)||row.currency!==part.currency)throw Error("Invalid consolidated snapshot");ids.add(row.id)}
  if(part.currency===target){
   const days=new Map<string,{expense:bigint;income:bigint;count:number}>();let e=0n,i=0n;
   for(const row of part.rows){const x=parseMinor(row.netExpense,target),y=parseMinor(row.income,target);e+=x;i+=y;if(x===0n&&y===0n)continue;const d=days.get(row.transaction_date)??{expense:0n,income:0n,count:0};d.expense+=x;d.income+=y;d.count++;days.set(row.transaction_date,d)}
   expenses+=e;income+=i;breakdown.push({currency:target,count:part.rows.length,expense:formatMinor(e,target),income:formatMinor(i,target)});
   for(const [date,d] of days)details.push({currency:target,date,rate:"1",count:d.count,expense:formatMinor(d.expense,target),income:formatMinor(d.income,target)});
  }else{
   const result=fxPreview(part.rows,part.currency,target,part.rates);
   if(!result.totals){missing.push(...result.missing.map(date=>({currency:part.currency,date})));continue}
   expenses+=aggregateMinor(result.totals.expense,target);income+=aggregateMinor(result.totals.income,target);
   breakdown.push({currency:part.currency,count:part.rows.length,...result.totals});details.push(...result.days.map(d=>({currency:part.currency,...d})));
  }
 }
 if(missing.length)return {missing,totals:null,breakdown:[],details:[]};
 return {missing,totals:{expense:formatMinor(expenses,target),income:formatMinor(income,target),surplus:formatMinor(income-expenses,target)},breakdown,details};
}
export function consolidatedCsv(result:ReturnType<typeof consolidate>,target:string,source:string,version:number,scope:string){
 if(!result.totals)throw Error("Incomplete rates");
 const rows=[["Source currency","Date","Rate","Rows","Converted net expenses","Converted net income","Target currency","Provider","Ledger version","Scope"],...result.details.map(d=>[d.currency,d.date,d.rate,String(d.count),d.expense,d.income,target,d.currency===target?"Identity (no conversion)":source,String(version),scope]),["TOTAL","","","",result.totals.expense,result.totals.income,target,source,String(version),scope]];
 return "\uFEFF"+rows.map((r,j)=>r.map((v,i)=>csvCell(v,j>0&&[2,3,4,5,8].includes(i))).join(",")).join("\r\n");
}
