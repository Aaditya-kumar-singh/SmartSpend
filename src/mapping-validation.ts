import {mappingSchema,sourceMoney,type MappingConfig,type VersionedAccount} from "../shared/normalization";
import type {RawRow} from "../shared/ingestion";

export function mappingProblems(config:MappingConfig,header:RawRow|undefined,account:VersionedAccount|undefined,manualCurrency?:string):string[]{
 const problems:string[]=[];
 if(!account)problems.push("Choose a statement account.");
 else if(account.archived||!account.owner_confirmed)problems.push("Choose an active, confirmed account.");
 else if(manualCurrency&&account.currency!==manualCurrency)problems.push("Choose an account in "+manualCurrency+".");
 if(!header)problems.push("Select the transaction header row.");
 else if(header.cells.filter(c=>c.trim()).length<3)problems.push("This row looks like account information or metadata, not a transaction header. Choose the row containing date, description and amount headings.");
 else{
  const fields:readonly (readonly [string,number|undefined,boolean])[]=[["Date",config.date,true],["Description",config.description,true],...(
   config.mode==="split"?[["Debit",config.debit,true],["Credit",config.credit,true]] as const:
   config.mode==="direction"?[["Amount",config.amount,true],["DR/CR",config.direction,true]] as const:
   [["Amount",config.amount,true]] as const),["Reference",config.reference,false],["Running balance",config.balance,false]];
  const used=new Set<number>();
  for(const [label,index,required] of fields){
   if(index===undefined&&!required)continue;
   if(index===undefined||!Number.isInteger(index)||index<0||index>=header.cells.length||!header.cells[index]?.trim()){problems.push("Select a valid "+label.toLowerCase()+" column.");continue}
   if(used.has(index))problems.push(label+" must use a different column.");
   used.add(index);
  }
 }
 if((config.opening===undefined)!==(config.closing===undefined))problems.push("Enter both opening and closing balances, or leave both empty.");
 if(account){for(const [label,value] of [["Opening",config.opening],["Closing",config.closing]] as const){if(value!==undefined){try{sourceMoney(value,account.currency,config.grouping)}catch{problems.push(label+" balance is not a valid "+account.currency+" amount for the selected number format.")}}}}
 if(!problems.length&&!mappingSchema.safeParse(config).success)problems.push("Review the selected account, header and mapping settings.");
 return problems;
}
const messages:Record<string,string>={
 BALANCE_OR_MAPPING_BLOCKED:"Approval is paused until the saved mapping is ready and balance checks pass (or no balances were supplied). Review the original statement and revise the mapping.",
 TYPE_DIRECTION_MISMATCH:"The economic type does not match the signed amount. Check the original credit or debit.",
 APPROVAL_CONFLICT:"This row already has a different approval. Refresh the ledger and review its evidence.",
 ROW_NOT_APPROVABLE:"This source row cannot be approved. Check its extraction and mapping.",
 INVALID_MAPPING:"The mapping is incomplete or contains conflicting columns. Check the suggested header, required fields and both balances.",
 INVALID_HEADER_COLUMNS:"One or more selected columns do not exist in the chosen header. Select the actual transaction headings.",
 ACCOUNT_OR_HEADER_NOT_FOUND:"The selected account or header is no longer available. Reopen the document preview and choose again.",
 INVALID_BALANCES:"Check the opening and closing balances and number format.",
 ACCOUNT_ARCHIVED:"This account is archived. Choose an active account.",
 MAPPING_VERSION_LIMIT:"The document has reached its mapping revision limit. Existing source evidence is preserved.",
 MAPPING_STALE_OR_LOCKED:"The document changed or is locked by approved transactions. Reopen its preview before retrying.",
 STALE_MAPPING:"The saved mapping has changed. Reopen the preview before continuing.",
 HEADER_MISSING:"The saved header is unavailable. Reopen the document preview.",
 NORMALIZATION_CONFLICT:"Normalization was interrupted by a conflicting update. Refresh and resume the saved mapping.",
 NORMALIZATION_INCOMPLETE:"Normalization is incomplete. Resume the saved mapping.",
 INVALID_VERSION:"The saved mapping version is invalid. Reopen the document preview.",
 AUTH_REQUIRED:"Sign in again to continue.",
 INVALID_ORIGIN:"The request could not be verified. Reload the application and try again."
};
export function mappingErrorMessage(code?:string,message?:string){return (code&&messages[code])||(message&&messages[message])||message||"The financial request could not be completed. Refresh the preview and try again."}
