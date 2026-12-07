import {currencyExponent,formatMinor,parseMinor,MAX_AGGREGATE_MINOR} from "./money";
import {csvCell} from "./export";
export type FxRow={id:string;currency:string;transaction_date:string;netExpense:string;income:string};
export function parseRates(text:string){
 if(text.length>500000)throw Error("Rate input too large");
 const rates=new Map<string,string>();
 for(const line of text.split(/\r?\n/)){
  if(!line.trim())continue;
  const [date,rate,...extra]=line.split(",").map(s=>s.trim());
  if(!date||!rate||extra.length||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||! /^(?:0|[1-9]\d{0,8})(?:\.\d{1,12})?$/.test(rate)||!/[1-9]/.test(rate))throw Error("Use valid YYYY-MM-DD,positive decimal rate on each line");
  if(rates.has(date))throw Error("Duplicate rate date: "+date);rates.set(date,rate);
 }
 return rates;
}
function convert(n:bigint,source:string,target:string,rate:string){
 const [whole,frac=""]=rate.split("."),numerator=BigInt(whole!+frac)*10n**BigInt(currencyExponent(target)),denominator=10n**BigInt(frac.length+currencyExponent(source));
 const magnitude=(n<0n?-n:n)*numerator,q=magnitude/denominator,r=magnitude%denominator;
 const rounded=q+(r*2n>denominator||r*2n===denominator&&q%2n===1n?1n:0n);
 if(rounded>MAX_AGGREGATE_MINOR)throw Error("Converted amount exceeds report limit");
 return n<0n?-rounded:rounded;
}
export function fxPreview(rows:FxRow[],source:string,target:string,rates:Map<string,string>){
 if(source===target)throw Error("Select a different target currency");
 currencyExponent(source);currencyExponent(target);
 const seen=new Set<string>(),missing=new Set<string>(),days=new Map<string,{rate:string;count:number;expense:bigint;income:bigint}>();
 let expense=0n,income=0n;
 for(const row of rows){
  if(row.currency!==source||seen.has(row.id))throw Error("Invalid FX snapshot");seen.add(row.id);
  const e=parseMinor(row.netExpense,source),i=parseMinor(row.income,source);
  if(e===0n&&i===0n)continue;
  const rate=rates.get(row.transaction_date);
  if(!rate){missing.add(row.transaction_date);continue}
  const ce=convert(e,source,target,rate),ci=convert(i,source,target,rate);
  expense+=ce;income+=ci;
  const d=days.get(row.transaction_date)??{rate,count:0,expense:0n,income:0n};d.count++;d.expense+=ce;d.income+=ci;days.set(row.transaction_date,d);
 }
 if(missing.size)return {missing:[...missing].sort(),totals:null,days:[]};
 return {missing:[],totals:{expense:formatMinor(expense,target),income:formatMinor(income,target)},days:[...days].sort(([a],[b])=>a.localeCompare(b)).map(([date,d])=>({date,rate:d.rate,count:d.count,expense:formatMinor(d.expense,target),income:formatMinor(d.income,target)}))};
}
export function fxCsv(result:ReturnType<typeof fxPreview>,source:string,target:string,provider:string,version:number,scope:string){
 if(!result.totals)throw Error("Missing historical rates");
 const header=["Date","Source currency","Target currency","Target units per source unit","Converted rows","Converted net expenses","Converted net income","Rate source (user supplied)","Ledger version","Filters"];
 const rows=result.days.map(d=>[d.date,source,target,d.rate,String(d.count),d.expense,d.income,provider,String(version),scope]);
 rows.push(["TOTAL",source,target,"",String(result.days.reduce((n,d)=>n+d.count,0)),result.totals.expense,result.totals.income,provider,String(version),scope]);
 return "\uFEFF"+[header.map(v=>csvCell(v)).join(","),...rows.map(r=>r.map((v,i)=>csvCell(v,[3,4,5,6,8].includes(i))).join(","))].join("\r\n");
}
