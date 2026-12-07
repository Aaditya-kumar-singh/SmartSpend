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

import {readFile} from "node:fs/promises";
import * as XLSX from "xlsx";
import Papa from "papaparse";
const A="/api/v1/analytics",C="/api/v1/classification";
test("filtered reports, split refund inheritance, versioned exports and responsive navigation",async({request,page})=>{
 const tag=randomUUID().slice(0,8),accountId=await account(request,"Report "+tag);
 const d=await statement(request,"report-"+tag,accountId,[["2026-09-01","Food "+tag,"-100","F"],["2026-09-02","Travel "+tag,"-200","T"],["2026-10-01","Refund "+tag,"150","R"],["2026-10-02","Salary "+tag,"500","S"],["2026-10-03","Pending "+tag,"-7.25","P"],["2026-10-04","=1+1 "+tag,"-10","E"]]);
 const food=await approve(request,d,0,"purchase"),travel=await approve(request,d,1,"purchase"),refund=await approve(request,d,2,"purchase_refund");await approve(request,d,3,"income");await approve(request,d,5,"purchase");
 const classRow=async(id:string,categoryId:string)=>{const preview=await (await request.get(C+"/preview")).json();const row=preview.rows.find((r:{id:string})=>r.id===id);await post(request,C+"/apply",{id:randomUUID(),version:preview.version,mode:"manual",categoryId,rows:[{id,revision:row.revision,transactionRevision:row.transaction_revision}],reason:"Verified test category"},201)};
 await classRow(food.transactionId,"food");await classRow(travel.transactionId,"travel");
 const link=(leftId:string,amount:string)=>({id:randomUUID(),kind:"purchase_refund",leftId,rightId:refund.transactionId,leftRevision:1,rightRevision:1,amount,reason:"Split refund evidence"});
 await post(request,R+"/links",link(food.transactionId,"100.00"),201);await post(request,R+"/links",link(travel.transactionId,"50.00"),201);
 const filter="currency=INR&account="+accountId;
 const get=async(path:string)=>{const res=await request.get(A+path);expect(res.status(),await res.text()).toBe(200);return res.json()};
 const summary=await get("/summary?"+filter);expect(summary.summary).toMatchObject({gross:"310.00",refunds:"150.00",netExpense:"160.00",income:"500.00",surplus:"340.00",count:5});
 expect(summary.review).toMatchObject({pending:1,pendingValue:"7.25"});
 const months=summary.months;expect(months.find((x:{label:string})=>x.label==="2026-10")).toMatchObject({netExpense:"-140.00",income:"500.00"});
 const category=await get("/summary?"+filter+"&category=travel");expect(category.summary).toMatchObject({gross:"200.00",refunds:"50.00",netExpense:"150.00",count:2});
 const list=await get("/transactions?"+filter+"&category=travel&version="+category.version);
 expect(list.rows.find((r:{id:string})=>r.id===refund.transactionId)).toMatchObject({amount:"150.00",netExpense:"-50.00",categories:"Travel & Transportation",source_count:1});
 expect((await get("/summary?"+filter+"&from=2026-10-01&to=2026-10-31&category=food")).summary.netExpense).toBe("-100.00");
 expect((await get("/summary?currency=USD")).summary.count).toBe(0);
 expect((await request.get(A+"/summary?from=2026-11-01&to=2026-10-01")).status()).toBe(422);
 await page.setViewportSize({width:1440,height:900});await page.goto("/#transactions",{waitUntil:"domcontentloaded",timeout:30000});
 const ui=page.getByRole("region",{name:"Transaction tracker"});await ui.getByLabel("Account",{exact:true}).selectOption(accountId);await ui.getByRole("button",{name:"Apply filters"}).click();await expect(ui.getByText("1–5 of 5")).toBeVisible();
 const [csv]=await Promise.all([page.waitForEvent("download"),ui.getByRole("button",{name:"Export CSV"}).click()]);const csvPath=await csv.path();expect(csvPath).not.toBeNull();
 const parsed=Papa.parse<Record<string,string>>((await readFile(csvPath!,"utf8")).replace(/^\uFEFF/,""),{header:true});expect(parsed.data).toHaveLength(5);expect(parsed.data.find(r=>r.Description?.includes("=1+1"))?.Description).toBe("'=1+1 "+tag);
 const [xlsx]=await Promise.all([page.waitForEvent("download"),ui.getByRole("button",{name:"Export Excel"}).click()]);const xlsxPath=await xlsx.path();const book=XLSX.read(await readFile(xlsxPath!),{type:"buffer"});const sheet=book.Sheets.Transactions!;expect(XLSX.utils.sheet_to_json(sheet)).toHaveLength(5);expect(Object.values(sheet).some(v=>v&&typeof v==="object"&&"f" in v)).toBe(false);expect(book.SheetNames).toContain("Report scope");
 await page.goto("/#analytics",{waitUntil:"domcontentloaded",timeout:30000});
 const analytics=page.getByRole("region",{name:"Financial report"});
 await analytics.getByLabel("Account",{exact:true}).selectOption(accountId);
 await analytics.getByRole("button",{name:"Apply filters"}).click();
 await expect(analytics.getByText("1–5 of 5")).toBeVisible();
 const [monthly]=await Promise.all([page.waitForEvent("download"),analytics.getByRole("button",{name:"Download monthly report"}).click()]);
 const monthlyRows=Papa.parse<Record<string,string>>((await readFile((await monthly.path())!,"utf8")).replace(/^\uFEFF/,""),{header:true}).data;
 expect(monthlyRows.find(r=>r.Month==="2026-10")?.["Net expenses"]).toBe("-140.00");
 await analytics.getByRole("button",{name:"Analyze filtered history"}).click();
 await expect(analytics.getByRole("heading",{name:"Possible recurring payments (0)"})).toBeVisible();
 await analytics.getByLabel("Historical rate source").fill("Synthetic test rates");
 await analytics.getByLabel("Historical rates (date, rate per line)").fill("2026-09-01,1");
 await analytics.getByRole("button",{name:"Calculate conversion"}).click();
 await expect(analytics.getByText(/No converted totals: missing rates/)).toBeVisible();
 await analytics.getByLabel("Historical rates (date, rate per line)").fill("2026-09-01,1\n2026-09-02,1\n2026-10-01,1\n2026-10-02,1\n2026-10-04,1");
 await analytics.getByRole("button",{name:"Calculate conversion"}).click();
 await expect(analytics.getByText("USD 160.00",{exact:true})).toBeVisible();
 await expect(analytics.getByText("USD 500.00",{exact:true})).toBeVisible();
 await page.goto("/#overview",{waitUntil:"domcontentloaded",timeout:30000});await expect(page.getByRole("region",{name:"Financial report"}).getByText("Income less expenses",{exact:true})).toBeVisible();
 await page.screenshot({path:"test-results/stage6-desktop.png",fullPage:true});
 for(const width of [1024,768,360]){await page.setViewportSize({width,height:800});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)}
 await page.screenshot({path:"test-results/stage6-mobile.png",fullPage:true});
 await page.getByRole("button",{name:"Toggle navigation"}).click();await page.getByRole("link",{name:"Transactions",exact:true}).click();await expect(page.getByRole("region",{name:"Transaction tracker"})).toBeVisible();
 await page.emulateMedia({colorScheme:"dark"});await page.screenshot({path:"test-results/stage6-dark.png",fullPage:true});
 await post(request,R+"/links/"+(await (await request.get(R+"/history")).json()).links.find((x:{kind:string})=>x.kind==="purchase_refund").id+"/undo",{reason:"Change ledger version"},200);
 expect((await request.get(A+"/transactions?"+filter+"&version="+summary.version)).status()).toBe(409);
});
