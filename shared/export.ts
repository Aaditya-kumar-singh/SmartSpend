// Escape untrusted spreadsheet text, including formula prefixes hidden by whitespace/control characters.
export function safeCsvText(value:string):string{
 const clean=value.replace(/\u0000/g,"");
 const probe=clean.normalize("NFKC").replace(/^[\s\p{Cc}\p{Cf}]+/u,""); return /^[=+\-@]/u.test(probe)||/^[\t\r\n]/.test(clean)?"'"+clean:clean;
}
export function csvCell(value:string,financial=false):string{
 const s=financial&&/^-?\d+(?:\.\d+)?$/.test(value)?value:safeCsvText(value);
 return '"'+s.replaceAll('"','""')+'"';
}
export const exportColumns=["ID","Date","Description","Merchant","Category allocation","Account","Masked identifier","Currency","Signed account amount (whole transaction)","Type","Payment method","Scoped gross expense","Scoped refund","Scoped expense reversal","Scoped net expense","Scoped net income","Scoped merchant net income","Merchant fees (subset of gross)","Source count","Source locators (up to 20)","Ledger version","Scoped cash outflow (separate)","Report filters","Effective description","Masked reference","Inclusion reason","Record kind"] as const;
export type ExportRow={id:string;transaction_date:string;description:string;effective_description?:string|null;masked_reference?:string|null;inclusion_reason?:string;merchants:string;categories:string;account_name:string;masked_identifier:string|null;currency:string;amount:string;type:string;payment_method:string;gross:string;refunds:string;reversals:string;netExpense:string;income:string;merchantIncome:string;merchantFees:string;source_count:number;sources:unknown[];cashOutflow?:string};
export function exportCells(r:ExportRow,version:number,scope=""):string[]{return [r.id,r.transaction_date,r.description,r.merchants,r.categories,r.account_name,r.masked_identifier?"•••• "+r.masked_identifier.slice(-4):"",r.currency,r.amount,r.type,r.payment_method,r.gross,r.refunds,r.reversals,r.netExpense,r.income,r.merchantIncome,r.merchantFees,String(r.source_count),JSON.stringify(r.sources),String(version),r.cashOutflow??"",scope,r.effective_description??r.description,r.masked_reference??"",r.inclusion_reason??"Approved canonical transaction; contributions match report filters","transaction"]}
export function exportCsv(rows:ExportRow[],version:number,scope=""):string{
 const financial=new Set([8,11,12,13,14,15,16,17,18,20,21]);
 const records=rows.map(r=>exportCells(r,version,scope));
 // Empty CSV retains scope without inventing a transaction or monetary values.
 if(!records.length){records.push(exportColumns.map(c=>c==="Ledger version"?String(version):c==="Report filters"?scope:c==="Currency"?new URLSearchParams(scope).get("currency")??"":c==="Inclusion reason"?"No approved transactions match the report filters":c==="Record kind"?"report metadata":""))}
 return "\uFEFF"+[exportColumns.map(c=>csvCell(c)).join(","),...records.map(r=>r.map((v,i)=>csvCell(v,financial.has(i))).join(","))].join("\r\n");
}
