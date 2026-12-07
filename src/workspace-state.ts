import {useSyncExternalStore} from "react";
import {getPreferences,subscribePreferences} from "./preferences";
import {currencySchema,transactionTypeSchema} from "../shared/contracts";

export type ReportFilter={
 currency:string;
 from:string;
 to:string;
 account:string;
 category:string;
 type:string;
 payment:string;
 q:string;
 dimension:string;
};

export const defaultReportFilter=():ReportFilter=>({
 currency:getPreferences().currency,
 from:"",
 to:"",
 account:"",
 category:"",
 type:"",
 payment:"",
 q:"",
 dimension:"category"
});

const FILTER_KEY="smartspend.report-filter.v1";

function sanitizeFilter(raw:unknown):ReportFilter{
 const base=defaultReportFilter();
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return base;
 const r=raw as Record<string,unknown>;
 const str=(k:keyof ReportFilter,max=120)=>typeof r[k]==="string"?r[k].slice(0,max):base[k];
 const dim=typeof r.dimension==="string"&&["category","merchant","account","payment","month"].includes(r.dimension)?r.dimension:base.dimension;
 const parsedCurrency=currencySchema.safeParse(r.currency),cur=parsedCurrency.success?parsedCurrency.data:base.currency;
 const kind=transactionTypeSchema.safeParse(r.type);
 return {
  currency:cur,
  from:str("from",10),
  to:str("to",10),
  account:str("account",64),
  category:str("category",80),
  type:kind.success?kind.data:"",
  payment:str("payment",64),
  q:str("q",120),
  dimension:dim
 };
}

// Financial search terms and account IDs stay in memory for the mounted workspace.
// Remove legacy unscoped storage, including data written by earlier versions.
try{sessionStorage.removeItem(FILTER_KEY)}catch{}
let currentFilter:ReportFilter=defaultReportFilter();
let lastCurrency=getPreferences().currency;
const filterListeners=new Set<()=>void>();
const subscribeFilter=(fn:()=>void)=>{filterListeners.add(fn);return()=>{filterListeners.delete(fn)}};

export const getWorkspaceFilter=():ReportFilter=>currentFilter;

export const useWorkspaceFilter=()=>useSyncExternalStore(subscribeFilter,getWorkspaceFilter,getWorkspaceFilter);

export function setWorkspaceFilter(next:ReportFilter){
 currentFilter=sanitizeFilter(next);
 filterListeners.forEach(fn=>fn());
}

export function resetWorkspaceFilter(){
 lastCurrency=getPreferences().currency;
 setWorkspaceFilter(defaultReportFilter());
}

export function syncWorkspaceCurrencyFromPrefs(){
 lastCurrency=getPreferences().currency;
 if(currentFilter.currency!==lastCurrency)setWorkspaceFilter({...currentFilter,currency:lastCurrency,account:""});
}
subscribePreferences(()=>{if(getPreferences().currency!==lastCurrency)syncWorkspaceCurrencyFromPrefs()});

export function formatLocator(locator:unknown):string{
 if(typeof locator==="string"){try{locator=JSON.parse(locator)}catch{return "Source record"}}
 if(!locator||typeof locator!=="object"||Array.isArray(locator))return "Source record";
 const loc=locator as Record<string,unknown>;
 if(loc.kind==="csv")return "CSV · Record "+String(loc.record??"?");
 if(loc.kind==="excel")return (loc.sheet?String(loc.sheet):"Sheet")+" · Row "+String(loc.row??"?");
 if(loc.kind==="pdf")return "PDF · Page "+String(loc.page??"?")+" · Row "+String(loc.row??"?");
 return "Source record";
}

export function formatSourceRecord(source:unknown):{title:string;meta:string;cells:string[]}{
 if(!source||typeof source!=="object")return {title:"Source record",meta:"",cells:[]};
 const s=source as Record<string,unknown>;
 const filename=typeof s.filename==="string"?s.filename:"";
 const loc=formatLocator(s.locator??s);
 const linkReason=typeof s.linkReason==="string"?s.linkReason:typeof s.reason==="string"?s.reason:"";
 const rawObj=s.raw&&typeof s.raw==="object"?s.raw as Record<string,unknown>:s;
 const cells=Array.isArray(rawObj.cells)?rawObj.cells.map(c=>String(c??"")):[];
 return {
  title:filename||loc,
  meta:[filename?loc:"",linkReason].filter(Boolean).join(" · "),
  cells
 };
}

export function formatJsonSummary(raw:string|null):{key:string;value:string}[]{
 if(!raw)return [];
 try{
  const parsed=JSON.parse(raw) as unknown;
  if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))return [{key:"Value",value:String(parsed)}];
  return Object.entries(parsed as Record<string,unknown>)
   .filter(([,v])=>v!==undefined&&v!==null&&v!=="")
   .map(([k,v])=>({
    key:k.replaceAll("_"," "),
    value:typeof v==="object"?JSON.stringify(v):String(v)
   }));
 }catch{
  return [{key:"Raw",value:raw}];
 }
}

export const DOCUMENT_STAGES=[
 {id:"upload",label:"1. Upload & hash"},
 {id:"map",label:"2. Column mapping"},
 {id:"review",label:"3. Balance & row review"},
 {id:"ledger",label:"4. Approved ledger"}
] as const;

export function documentStageIndex(status:string):number{
 if(status==="uploading"||status==="verified")return 0;
 if(status==="needs_mapping")return 1;
 if(status==="processing"||status==="preview_ready"||status==="partially_committed")return 2;
 if(status==="committed")return 3;
 return 1;
}
