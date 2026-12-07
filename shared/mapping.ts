import type {RawRow} from "./ingestion";
export type Mapping={date:number;description:number;debit?:number;credit?:number;amount?:number;direction?:number;reference?:number;balance?:number};
const aliases={
 date:["date","transaction date","txn date","booking day","posting date","booking date","value date","trans date"],
 description:["description","narration","particulars","details","transaction description","transaction details","remarks","memo"],
 debit:["withdrawal","withdrawals","debit amount","debit","withdrawal amount","money out"],
 credit:["deposit","deposits","credit amount","credit","deposit amount","money in"],
 amount:["amount","signed value","transaction amount","txn amount","signed amount"],
 direction:["dr/cr","dr cr","dr-cr","debit/credit","debit credit","direction","cr/dr","cr-dr"],
 reference:["reference","reference number","reference no","ref no","transaction reference","utr","cheque no"],
 balance:["balance","running balance"],
} as const;
const key=(v:string)=>v.normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ").replace(/[.:]+$/,"").replace(/\s*[/\-]\s*/g,"/");
export function suggestMapping(cells:string[]):Mapping|null{
 const hits=(names:readonly string[])=>cells.flatMap((v,i)=>names.some(n=>key(n)===key(v))?[i]:[]);
 const matches=Object.fromEntries(Object.entries(aliases).map(([k,v])=>[k,hits(v)])) as Record<keyof typeof aliases,number[]>;
 // Distinguish absent from ambiguous: conflicting direction/amount columns cannot imply signed layout.
 if(["date","description","debit","credit","amount","direction"].some(k=>matches[k as keyof typeof aliases].length>1))return null;
 const {date:[date],description:[description],debit:[debit],credit:[credit],amount:[amount],direction:[direction]}=matches;
 if(date===undefined||description===undefined)return null;
 const optional={...(matches.reference.length===1?{reference:matches.reference[0]}:{}),...(matches.balance.length===1?{balance:matches.balance[0]}:{})};
 if(debit!==undefined&&credit!==undefined&&amount===undefined&&direction===undefined)return {date,description,debit,credit,...optional};
 if(amount!==undefined&&debit===undefined&&credit===undefined)return direction===undefined?{date,description,amount,...optional}:{date,description,amount,direction,...optional};
 return null;
}
export function findHeader(rows:RawRow[]):{row:RawRow;mapping:Mapping}|null{
 for(const row of rows.slice(0,30)){const mapping=suggestMapping(row.cells);if(mapping)return {row,mapping}}
 return null;
}
