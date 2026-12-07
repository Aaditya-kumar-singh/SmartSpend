export type Rule={id:string;pattern:string;mode:"exact"|"contains";account_id:string|null;type:string;priority:number;category_id:string|null;merchant_name:string|null;enabled:number};
export type ClassInput={description:string;account_id:string;type:string;account_type:string;payment_method:string};
export type Suggestion={categoryId:string;merchant:string|null;paymentMethod:string;source:"rule"|"alias"|"pattern"|"inherited";explanation:string;review:boolean};
export const normalizeText=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim().replace(/\s+/g," ");
const has=(text:string,pattern:string)=>(" "+text+" ").includes(" "+pattern+" ");
export function paymentMethod(row:ClassInput):string{
 if(row.payment_method!=="unknown")return row.payment_method;
 const t=normalizeText(row.description);
 if(has(t,"upi"))return "UPI";
 for(const method of ["imps","neft","rtgs","ach","nach"])if(has(t,method))return method.toUpperCase();
 if(has(t,"atm"))return "ATM";
 if(row.account_type==="card")return "Card";
 if(row.account_type==="cash")return "Cash";
 return "unknown";
}
const patterns:[string,string,string][]=[
 ["swiggy instamart","Swiggy Instamart","groceries"],["instamart","Swiggy Instamart","groceries"],["swiggy order","Swiggy","food"],["zomato","Zomato","food"],["blinkit","Blinkit","groceries"],["bigbasket","BigBasket","groceries"],["uber eats","Uber Eats","food"],["uber trip","Uber","travel"],["uber ride","Uber","travel"],["ola cabs","Ola","travel"],["indian oil","Indian Oil","travel"],["netflix","Netflix","subscriptions"],["spotify","Spotify","subscriptions"],["irctc","IRCTC","travel"],["apollo pharmacy","Apollo Pharmacy","health"],["bookmyshow","BookMyShow","entertainment"]
];
export function suggest(row:ClassInput,rules:Rule[],active:Set<string>,inherited?:{categoryId:string;merchant:string|null}):Suggestion{
 const t=normalizeText(row.description),method=paymentMethod(row);
 const result=(categoryId:string,merchant:string|null,source:Suggestion["source"],explanation:string,review=false):Suggestion=>({categoryId:active.has(categoryId)?categoryId:"uncategorized",merchant,paymentMethod:method,source,explanation,review:review||!active.has(categoryId)});
 const fallback=()=>result("uncategorized",null,"pattern","No unambiguous merchant or category evidence",true);
 // Category cannot override economic meaning; linked refunds/reversals inherit when unambiguous.
 if(inherited)return result(inherited.categoryId,inherited.merchant,"inherited","Linked original transaction category");
 const fixed:Record<string,string>={fee:"charges",interest_charge:"charges",gateway_fee:"charges",income:"income",interest_income:"income",internal_transfer:"transfers",card_payment:"transfers",gateway_settlement:"transfers",cash_withdrawal:"cash"};
 if(fixed[row.type])return result(fixed[row.type]!,null,"pattern","Confirmed economic type: "+row.type);
 if(!["purchase","purchase_refund","gateway_sale","gateway_refund"].includes(row.type))return fallback();
 const matching=rules.filter(r=>r.enabled&&r.type===row.type&&(!r.account_id||r.account_id===row.account_id)&&(!r.category_id||active.has(r.category_id))&&(r.mode==="exact"?t===r.pattern:has(t,r.pattern)));
 if(matching.length){
  const priority=Math.max(...matching.map(r=>r.priority)),best=matching.filter(r=>r.priority===priority);
  if(new Set(best.map(r=>JSON.stringify([r.category_id,r.merchant_name&&normalizeText(r.merchant_name)]))).size>1)return result("uncategorized",null,"rule","Conflicting rules at priority "+priority,true);
  const r=best[0]!;
  if(r.category_id)return result(r.category_id,r.merchant_name,"rule","Rule "+r.id+" matched: "+r.pattern);
  const pattern=patterns.find(([p])=>has(normalizeText(r.merchant_name??""),p));
  return result(pattern?.[2]??"uncategorized",r.merchant_name,"alias","Verified merchant alias: "+r.pattern,!pattern);
 }
 // Assignment example: suggest Shopping for the exact descriptor only, but require confirmation because Amazon Pay is a payment intermediary.
 if(t==="amazon pay"&&row.type==="purchase")return result("shopping",null,"pattern","Assignment example: possible shopping purchase; Amazon Pay alone does not establish the underlying merchant. Confirm category.",true);
 if(has(t,"amazon pay")||has(t,"paytm")||has(t,"phonepe"))return fallback();
 const hits=patterns.filter(([p])=>has(t,p));
 // Prefer explicit specific pattern; competing categories abstain.
 const specific=hits.filter(([p])=>!hits.some(([q])=>q!==p&&has(q,p)));
 if(new Set(specific.map(x=>JSON.stringify([x[1],x[2]]))).size>1)return result("uncategorized",null,"pattern","Competing merchant signals",true);
 if(specific[0]){const [p,m,c]=specific[0];return result(c,m,"pattern","Matched narration phrase: "+p)}
 return fallback();
}
