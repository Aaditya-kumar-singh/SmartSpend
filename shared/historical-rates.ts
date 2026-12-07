import {currencyExponent} from "./money";
import {parseRates} from "./fx-preview";
export const RATE_PROVIDER="Frankfurter v2 reference rates";
export const RATE_URL="https://api.frankfurter.dev/v2/rates";
export async function historicalRates(source:string,target:string,dates:string[],signal?:AbortSignal,request:typeof fetch=fetch){
 currencyExponent(source);currencyExponent(target);
 const wanted=[...new Set(dates)].sort();
 if(wanted.length>10000||wanted.some(d=>!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d))throw Error("Invalid historical dates");
 const rates=new Map<string,string>();
 if(source===target){for(const d of wanted)rates.set(d,"1");return rates}
 for(let i=0;i<wanted.length;){
  const start=wanted[i]!,limit=Date.parse(start)+365*86400000;let j=i+1;
  while(j<wanted.length&&Date.parse(wanted[j]!)<=limit)j++;
  const selected=new Set(wanted.slice(i,j));
  const url=new URL(RATE_URL);url.search=new URLSearchParams({base:source,quotes:target,from:start,to:wanted[j-1]!}).toString();
  const r=await request(url,{signal,credentials:"omit",referrerPolicy:"no-referrer",redirect:"error"});
  if(!r.ok)throw Error("Historical rate service unavailable. Try again or enter rates manually.");
  const rows:unknown=await r.json();
  if(!Array.isArray(rows)||rows.length>400)throw Error("Invalid historical rate response");
  for(const row of rows){
   if(row?.base!==source||row?.quote!==target||typeof row.date!=="string"||typeof row.rate!=="number"||!Number.isFinite(row.rate))throw Error("Invalid rate provider response");
   if(!selected.has(row.date))continue;
   if(rates.has(row.date))throw Error("Duplicate provider rate date");
   const rate=row.rate.toFixed(12).replace(/\.?0+$/,"");
   const valid=parseRates(row.date+","+rate);rates.set(row.date,valid.get(row.date)!);
  }
  i=j;
 }
 return rates;
}
