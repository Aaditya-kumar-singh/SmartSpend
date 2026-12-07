import {test,expect,type APIRequestContext} from "@playwright/test";
import {randomUUID,createHash} from "node:crypto";
const H={"X-SmartSpend-Request":"1"},L="/api/v1/ledger",R="/api/v1/reconciliation",D="/api/v1/documents";
async function post(r:APIRequestContext,path:string,data:unknown,status:number){const res=await r.post(path,{headers:H,data});expect(res.status(),path+" "+await res.text()).toBe(status);return res.json()}
async function account(r:APIRequestContext,name:string,type="bank",currency="INR"){const id=randomUUID();await post(r,L+"/accounts",{id,name,institution:"Synthetic",type,currency,ownerConfirmed:true},201);return id}
async function statement(r:APIRequestContext,tag:string,accountId:string,values:string[][]){
 const rows=[["Date","Description","Amount","Reference"],...values],bytes=Buffer.from(rows.map(x=>x.join(",")).join("\n"));
 const init=await post(r,D,{filename:tag+".csv",size:bytes.length,format:"csv",sha256:createHash("sha256").update(bytes).digest("hex")},201);
 const id=init.document.id,path=D+"/"+id;
 expect((await r.put(path+"/chunks/0",{headers:H,data:bytes})).status()).toBe(201);
 expect((await r.post(path+"/finalize",{headers:H})).status()).toBe(200);
 await post(r,path+"/staging",rows.map((cells,i)=>({locator:{kind:"csv",record:i+1,offset:i,end:i+1},cells,issues:[]})),200);
 await post(r,path+"/staging/complete",{count:rows.length},200);
 const p=await (await r.get(path+"/preview")).json();
 const config={accountId,headerId:p.rows[0].id,date:0,description:1,mode:"signed",amount:2,reference:3,dateOrder:"ISO",grouping:"none",signedConvention:"outflow-negative",order:"oldest-first"};
 await post(r,L+"/documents/"+id+"/mapping",{revision:p.document.revision,config},201);
 await post(r,L+"/documents/"+id+"/normalize",{version:1},200);
 const done=await post(r,L+"/documents/"+id+"/normalize",{version:1},200);expect(done.done).toBe(true);
 return {id,rows:p.rows.slice(1) as {id:string}[]};
}
type Doc=Awaited<ReturnType<typeof statement>>;
async function approve(r:APIRequestContext,d:Doc,i:number,type:string,status=201){return post(r,L+"/documents/"+d.id+"/approve",{version:1,rawId:d.rows[i]!.id,type,reason:"Synthetic explicit review"},status)}
async function totals(r:APIRequestContext){const t=await (await r.get(R+"/totals")).json();return t.currencies.find((x:{currency:string})=>x.currency==="INR")??{grossExpense:"0.00",refunds:"0.00",netExpense:"0.00",income:"0.00",merchantIncome:"0.00",merchantFees:"0.00",neutralLegs:0,count:0}}
const minor=(s:string)=>BigInt(s.replace(".",""));

const C="/api/v1/classification";
test("category suggestions, scoped learned rules, bulk apply and financial invariants",async({request,page})=>{
 const tag=randomUUID().slice(0,8),a=await account(request,"Category "+tag);
 const d=await statement(request,"categories-"+tag,a,[["2026-12-01","UPI SWIGGY ORDER "+tag,"-120","A"],["2026-12-02","SWIGGY INSTAMART "+tag,"-240","B"],["2026-12-03","AMAZON PAY "+tag,"-350","C"]]);
 const ids:string[]=[];for(let j=0;j<3;j++)ids.push((await approve(request,d,j,"purchase")).transactionId);
 const before=await totals(request);
 const get=async()=>await (await request.get(C+"/preview")).json();
 let p=await get();const find=(idx:number)=>p.rows.find((r:{id:string})=>r.id===ids[idx]);
 const sel=(r:{id:string;revision:number;transaction_revision:number})=>({id:r.id,revision:r.revision,transactionRevision:r.transaction_revision});
 expect(find(0).suggestion.categoryId).toBe("food");expect(find(1).suggestion.categoryId).toBe("groceries");expect(find(2).suggestion.review).toBe(true);
 const batch={id:randomUUID(),version:p.version,mode:"suggested",rows:[sel(find(0)),sel(find(1))],reason:"Reviewed suggestions"};
 await post(request,C+"/apply",batch,201);await post(request,C+"/apply",batch,200);
 await post(request,C+"/apply",{...batch,id:randomUUID()},409);
 p=await get();expect(find(0).category_id).toBe("food");expect(find(1).category_id).toBe("groceries");expect(find(0).transaction_revision).toBe(1);
 const cat=randomUUID();await post(request,C+"/categories",{id:cat,name:"Work meals "+tag},201);
 await post(request,C+"/categories",{id:randomUUID(),name:"Food & Dining"},409);
 await post(request,C+"/apply",{id:randomUUID(),version:p.version,mode:"manual",categoryId:cat,rows:[sel(find(0))],reason:"Stale settings"},409);
 p=await get();await post(request,C+"/apply",{id:randomUUID(),version:p.version,mode:"manual",categoryId:cat,merchant:"Swiggy",rows:[sel(find(0))],reason:"Confirmed work meal"},201);
 const ruleId=randomUUID();await post(request,C+"/rules",{id:ruleId,pattern:"AMAZON PAY",mode:"contains",accountId:a,type:"purchase",priority:70,categoryId:cat,merchant:"Verified vendor",reason:"Explicit known merchant"},201);
 p=await get();expect(find(2).suggestion).toMatchObject({categoryId:cat,merchant:"Verified vendor",source:"rule",review:false});
 await post(request,C+"/apply",{id:randomUUID(),version:p.version,mode:"suggested",rows:[sel(find(0)),sel(find(2))],reason:"Manual protection"},409);
 p=await get();expect(find(2).category_id).toBeNull();
 // Confirm a learned rule in the actual browser.
 await page.goto("/#rules");const ui=page.getByRole("region",{name:"Categorization"});
 await ui.getByLabel("Select AMAZON PAY "+tag).check();
 await ui.getByLabel("Classification reason").fill("Confirmed known vendor");
 await ui.getByRole("button",{name:"Apply selected suggestions"}).click();
 await expect(ui.getByText("Classification saved.")).toBeVisible();
 p=await get();expect(find(2).category_id).toBe(cat);expect(find(2).merchant).toBe("Verified vendor");expect(find(0).source).toBe("manual");
 await post(request,C+"/rules/"+ruleId+"/disable",{},200);
 await post(request,C+"/categories/"+cat+"/archive",{},200);
 p=await get();expect(find(2).category_id).toBe(cat);expect(find(2).suggestion.review).toBe(true);
 expect(await totals(request)).toEqual(before);
});
