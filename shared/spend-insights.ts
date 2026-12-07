import {formatMinor,parseMinor} from "./money";
import {csvCell,type ExportRow} from "./export";

export type InsightRow=Pick<ExportRow,"id"|"currency"|"transaction_date"|"merchants"|"type"|"amount"|"gross">&{account_id?:string;account_name:string};
export type Recurring={merchant:string;account:string;cadence:"Weekly"|"Monthly";count:number;lastDate:string;lastAmount:string};
export type Unusual={id:string;merchant:string;account:string;date:string;amount:string;baseline:string;priorCount:number};
const day=(date:string)=>Date.parse(date+"T00:00:00Z")/86400000;
const abs=(n:bigint)=>n<0n?-n:n;
const order=(a:bigint,b:bigint)=>a<b?-1:a>b?1:0;
export function spendInsights(rows:InsightRow[],currency:string){
 const groups=new Map<string,{row:InsightRow;amount:bigint;day:number}[]>(),seen=new Set<string>();
 for(const row of rows){
  if(row.currency!==currency||seen.has(row.id))throw Error("Invalid insight snapshot");
  seen.add(row.id);
  if(row.type!=="purchase"||!row.account_id||!row.merchants.trim()||row.merchants==="Unknown merchant")continue;
  const amount=parseMinor(row.gross,currency),date=day(row.transaction_date);
  if(amount<=0n||parseMinor(row.amount,currency)!==-amount||!Number.isInteger(date))continue;
  const key=JSON.stringify([row.account_id,row.merchants]);
  const group=groups.get(key)??[];group.push({row,amount,day:date});groups.set(key,group);
 }
 const recurring:Recurring[]=[],unusual:Unusual[]=[];
 for(const group of groups.values()){
  group.sort((a,b)=>a.day-b.day||a.row.id.localeCompare(b.row.id));
  const latest=group[group.length-1]!;
  for(const [cadence,min,max] of [["Weekly",6,8],["Monthly",25,35]] as const){
   let count=1;
   for(let i=group.length-1;i>0;i--){
    const next=group[i]!,prev=group[i-1]!,gap=next.day-prev.day;
    if(gap<min||gap>max||abs(prev.amount-latest.amount)*5n>latest.amount)break;
    count++;
   }
   if(count>=3){recurring.push({merchant:latest.row.merchants,account:latest.row.account_name,cadence,count,lastDate:latest.row.transaction_date,lastAmount:formatMinor(latest.amount,currency)});break}
  }
  // Compare against at most five preceding distinct days; same-day charges
  // cannot establish history. Use the largest charge on each day.
  const history:{day:number;amount:bigint}[]=[];
  for(let i=0;i<group.length;){
   let j=i+1;while(j<group.length&&group[j]!.day===group[i]!.day)j++;
   const prior=history.map(h=>h.amount).sort(order),middle=Math.floor(prior.length/2);
   // Twice the median, avoiding fractional minor units.
   const twiceMedian=prior.length%2?2n*prior[middle]!: (prior[middle-1]??0n)+(prior[middle]??0n);
   let largest=0n;
   for(const item of group.slice(i,j)){
    if(item.amount>largest)largest=item.amount;
    if(prior.length>=3&&twiceMedian>0n&&item.amount>=twiceMedian){
     unusual.push({id:item.row.id,merchant:item.row.merchants,account:item.row.account_name,date:item.row.transaction_date,amount:formatMinor(item.amount,currency),baseline:formatMinor((twiceMedian+1n)/2n,currency),priorCount:prior.length});
    }
   }
   history.push({day:group[i]!.day,amount:largest});if(history.length>5)history.shift();i=j;
  }
 }
 recurring.sort((a,b)=>b.lastDate.localeCompare(a.lastDate)||a.merchant.localeCompare(b.merchant));
 unusual.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
 return {recurring,unusual};
}

type MonthlyRow={label:string;count:number;gross:string;refunds:string;reversals:string;netExpense:string;income:string;surplus:string;merchantIncome:string;merchantFees:string;cashOutflow:string};
export function monthlySpendCsv(months:MonthlyRow[],currency:string,version:number,scope:string,truncated:boolean){
 const header=["Month","Currency","Approved transactions","Gross expenses","Refunds","Expense reversals","Net expenses","Net income","Income less expenses (not balance)","Merchant net income (separate)","Merchant fees (included in gross)","Cash outflow (separate)","Ledger version","Filters","Coverage"];
 const coverage=truncated?"Latest 120 monthly groups only; narrow filters for full coverage":"All months with approved transactions matching filters; partial months possible";
 const rows=months.map(m=>[m.label,currency,String(m.count),m.gross,m.refunds,m.reversals,m.netExpense,m.income,m.surplus,m.merchantIncome,m.merchantFees,m.cashOutflow,String(version),scope,coverage]);
 if(!rows.length)rows.push(["",currency,"","","","","","","","","","",String(version),scope,"No approved transactions match filters"]);
 return "\uFEFF"+[header.map(v=>csvCell(v)).join(","),...rows.map(r=>r.map((v,i)=>csvCell(v,i>=2&&i<=12)).join(","))].join("\r\n");
}
