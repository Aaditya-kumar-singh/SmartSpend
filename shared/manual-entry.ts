import {formatMinor,parseMinor} from "./money";
export type ManualEntry={date:string;description:string;amount:string;direction:"expense"|"income";currency:string;reference:string};
const quote=(s:string)=>'"'+s.replaceAll('"','""')+'"';
export function manualEntryCsv(entry:ManualEntry){
 const {date,direction,currency,reference}=entry,description=entry.description.trim();
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error("Enter a valid transaction date.");
 if(!description||description.length>300||/[\u0000-\u001f\u007f]/.test(description)||/^[=+@-]/.test(description))throw Error("Enter a plain-text description (no formula or control characters).");
 if(!/^[0-9a-f-]{36}$/.test(reference)||!["income","expense"].includes(direction))throw Error("Invalid manual entry reference.");
 const amount=parseMinor(entry.amount.trim(),currency);if(amount<=0n)throw Error("Enter a positive amount; select the direction separately.");
 const signed=formatMinor(direction==="expense"?-amount:amount,currency);
 return ["Date,Description,Amount,Reference,Origin,Currency",[date,description,signed,reference,"User-entered (not a bank statement)",currency].map(quote).join(",")].join("\r\n");
}
