import {z} from "zod";
import {currencySchema,transactionDateSchema,transactionTypeSchema} from "./contracts";
import {parseMinor,formatMinor,toD1Amount} from "./money";
import type {RawRow} from "./ingestion";
const col=z.number().int().min(0).max(63);
export const mappingSchema=z.object({
 accountId:z.uuid(),headerId:z.uuid(),date:col,description:col,
 mode:z.enum(["split","signed","direction"]),debit:col.optional(),credit:col.optional(),amount:col.optional(),direction:col.optional(),reference:col.optional(),balance:col.optional(),
 dateOrder:z.enum(["ISO","DMY","MDY","EXCEL1900","EXCEL1904"]),
 grouping:z.enum(["indian","western","none"]),signedConvention:z.enum(["outflow-negative","outflow-positive"]),
 order:z.enum(["oldest-first","newest-first"]),opening:z.string().max(40).optional(),closing:z.string().max(40).optional()
}).strict().superRefine((m,c)=>{
 const selected=[m.date,m.description,m.reference,m.balance,...(m.mode==="split"?[m.debit,m.credit]:m.mode==="direction"?[m.amount,m.direction]:[m.amount])];
 if((m.mode==="split"&&(m.debit===undefined||m.credit===undefined))||(m.mode!=="split"&&m.amount===undefined)||(m.mode==="direction"&&m.direction===undefined))c.addIssue({code:"custom",message:"Required amount columns missing"});
 const used=selected.filter(x=>x!==undefined);if(new Set(used).size!==used.length)c.addIssue({code:"custom",message:"Columns must be distinct"});
 if((m.opening===undefined)!==(m.closing===undefined))c.addIssue({code:"custom",message:"Provide both opening and closing balances or neither"});
});
export type MappingConfig=z.infer<typeof mappingSchema>;
export const accountSchema=z.object({name:z.string().trim().min(1).max(80),institution:z.string().trim().min(1).max(80),type:z.enum(["bank","card","cash","wallet","gateway"]),currency:currencySchema,maskedIdentifier:z.string().regex(/^\d{4}$/).optional(),ownerConfirmed:z.literal(true)}).strict();
export type Account={id:string;name:string;institution:string;type:string;currency:string;masked_identifier:string|null;owner_confirmed:number};
export type VersionedAccount=Account&{revision:number;archived:0|1};
export const accountEditSchema=z.object({revision:z.number().int().positive().max(Number.MAX_SAFE_INTEGER-1),name:z.string().trim().min(1).max(80),institution:z.string().trim().min(1).max(80),reason:z.string().trim().min(3).max(300),archived:z.boolean().optional()}).strict();
export type Normalized={disposition:"candidate"|"metadata"|"invalid";date?:string;description?:string;amount?:string;reference?:string|null;balance?:string;reason?:string};
const symbols:Record<string,string>={INR:"₹",USD:"$",EUR:"€",GBP:"£",JPY:"¥"};
export function sourceMoney(input:string,currency:string,grouping:MappingConfig["grouping"]):bigint{
 let s=input.trim(),negative=false;
 if(s.startsWith("(")&&s.endsWith(")")){negative=true;s=s.slice(1,-1).trim()}
 if(s.startsWith("-")||s.endsWith("-")){if(negative||s.startsWith("-")&&s.endsWith("-"))throw Error("Conflicting amount signs");negative=true;s=s.startsWith("-")?s.slice(1).trim():s.slice(0,-1).trim()}
 if(s.startsWith(currency+" "))s=s.slice(4).trim();
 const symbol=symbols[currency];if(symbol&&s.startsWith(symbol))s=s.slice(symbol.length).trim();
 if(s.includes(",")){
  const re=grouping==="indian"?/^\d{1,2}(?:,\d{2})*,\d{3}(?:\.\d+)?$/:grouping==="western"?/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/:null;
  if(!re?.test(s))throw Error("Invalid thousands grouping");s=s.replaceAll(",","");
 }
 if(!/^\d+(?:\.\d+)?$/.test(s))throw Error("Invalid amount text");
 s=s.replace(/^0+(?=\d)/,"");
 return parseMinor((negative?"-":"")+s,currency);
}
export function sourceDate(input:string,order:MappingConfig["dateOrder"]):string{
 const s=input.trim();let value=s;
 if(order==="EXCEL1900"||order==="EXCEL1904"){
  if(!/^\d{1,6}$/.test(s))throw Error("Invalid Excel date serial");
  const serial=Number(s);if(order==="EXCEL1900"&&(serial<1||serial===60))throw Error("Invalid Excel 1900 date serial");
  const epoch=order==="EXCEL1904"?Date.UTC(1904,0,1):Date.UTC(1899,11,31);
  const day=serial-(order==="EXCEL1900"&&serial>60?1:0);value=new Date(epoch+day*86400000).toISOString().slice(0,10);
 }else if(order!=="ISO"){
  const m=/^(\d{1,2})([/-])(\d{1,2})\2(\d{4})$/.exec(s);
  if(m){const a=m[1]!.padStart(2,"0"),b=m[3]!.padStart(2,"0");value=m[4]+"-"+(order==="DMY"?b+"-"+a:a+"-"+b)}
 }
 if(!transactionDateSchema.safeParse(value).success)throw Error("Invalid or unconfirmed date format");
 return value;
}
function beforeHeader(row:RawRow,header:RawRow):string|null{
 const a=row.locator,b=header.locator;
 if(a.kind!==b.kind)return "Different source format";
 if(a.kind==="excel"&&b.kind==="excel"){if(a.sheet!==b.sheet)return "Worksheet outside selected scope";if(a.row<=b.row)return "Header or preamble"}
 if(a.kind==="csv"&&b.kind==="csv"&&a.record<=b.record)return "Header or preamble";
 if(a.kind==="pdf"&&b.kind==="pdf"&&(a.page<b.page||a.page===b.page&&a.row<=b.row))return "Header or preamble";
 return null;
}
export function normalizeRow(row:RawRow,header:RawRow,m:MappingConfig,currency:string):Normalized{
 const skipped=beforeHeader(row,header);if(skipped)return {disposition:"metadata",reason:skipped};
 const same=row.cells.length===header.cells.length&&row.cells.every((x,i)=>x.trim().toLowerCase()===header.cells[i]?.trim().toLowerCase());
 if(same||row.cells.every(x=>!x.trim()))return {disposition:"metadata",reason:same?"Repeated header":"Blank row"};
 // Do not silently discard unrecognized summary/footer rows.
 try{
  if(row.issues.some(i=>!i.includes("date serial")&&!i.startsWith("First source column:")&&!(row.locator.kind==="pdf"&&/^OCR source: minimum word confidence (?:9[0-9]\.[0-9]|100\.0)%$/.test(i))))throw Error("Extraction issue: "+row.issues.join("; "));
  if(row.cells.length!==header.cells.length)throw Error("Column count differs from confirmed header");
  if(row.locator.kind==="pdf"&&header.positions&&row.positions){
   if(row.positions.length!==header.positions.length||row.positions.some((x,i)=>Math.abs(x-header.positions![i]!)>24))throw Error("PDF column alignment needs review");
  }
  const cell=(i:number|undefined)=>i===undefined?"":(row.cells[i]??"").trim();
  if(row.locator.kind==="excel"){
   const epochIssues=row.issues.map(i=>/^([A-Z]+)\d+: date serial .*; epoch (1900|1904)$/.exec(i)).filter((v):v is RegExpExecArray=>v!==null);
   const base=/^First source column: ([A-Z]+)$/.exec(row.issues.find(i=>i.startsWith("First source column:"))??"");
   const colIndex=(letters:string)=>[...letters].reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0)-1;
   const sourceColumn=m.date+(base?colIndex(base[1]!):0);
   if(epochIssues.some(i=>colIndex(i[1]!)===sourceColumn&&m.dateOrder!=="EXCEL"+i[2]))throw Error("Confirmed date format conflicts with workbook epoch");
  }
  const date=sourceDate(cell(m.date),m.dateOrder),description=cell(m.description);
  if(!description)throw Error("Missing description");
  const money=(i:number|undefined)=>sourceMoney(cell(i),currency,m.grouping);
  let amount:bigint;
  if(m.mode==="split"){
   const debit=cell(m.debit)?money(m.debit):0n,credit=cell(m.credit)?money(m.credit):0n;
   if(debit<0n||credit<0n||debit!==0n&&credit!==0n)throw Error("Conflicting debit and credit values");
   amount=credit-debit;
  }else if(m.mode==="direction"){
   const raw=money(m.amount),direction=cell(m.direction).toUpperCase();
   if(raw<0n)throw Error("Signed amount conflicts with DR/CR column");
   if(!["DR","DEBIT","CR","CREDIT"].includes(direction))throw Error("Unknown DR/CR direction");
   amount=direction==="DR"||direction==="DEBIT"?-raw:raw;
  }else{amount=money(m.amount);if(m.signedConvention==="outflow-positive")amount=-amount}
  toD1Amount(amount);
  const reference=cell(m.reference)||null;if(reference&&reference.length>256)throw Error("Reference too long");
  const balance=m.balance===undefined?undefined:formatMinor(money(m.balance),currency);
  return {disposition:"candidate",date,description,amount:formatMinor(amount,currency),reference,balance};
 }catch(e){return {disposition:"invalid",reason:e instanceof Error?e.message:"Normalization failed"}}
}
export const approvalTypeSchema=transactionTypeSchema.exclude(["unknown","reversal"]);
export function balanceStatus(input:{invalid:number;count:number;sum:bigint;opening?:bigint;closing?:bigint;card:boolean;runningMismatch:number;runningMissing:number;runningRequested:boolean}){
 const {invalid,count,sum,opening,closing,card,runningMismatch,runningMissing,runningRequested}=input;
 const requested=opening!==undefined||runningRequested;
 if(!requested)return {status:"unavailable" as const,reason:"No balances supplied"};
 if(invalid||!count||runningMissing)return {status:"incomplete" as const,reason:"Unresolved rows or missing running balances"};
 if(runningMismatch||opening!==undefined&&closing!==opening+(card?-sum:sum))return {status:"mismatch" as const,reason:"Statement balance does not reconcile"};
 return {status:"passed" as const,reason:"Available statement balance checks passed"};
}
