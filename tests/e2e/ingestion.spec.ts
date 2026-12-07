import { test,expect } from "@playwright/test";
import * as XLSX from "xlsx";
import { PDFDocument,StandardFonts } from "pdf-lib";
import { randomUUID } from "node:crypto";
test("real browser imports CSV, XLS, XLSX and PDF into local D1",async({page})=>{
 const tag=randomUUID().slice(0,8);
 const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([["Txn Date","Particulars","Amount","Dr/Cr"],["2026-11-15","Test "+tag,"840.05","DR"]]),"Statement");
 const pdf=await PDFDocument.create(),p=pdf.addPage([595,842]),font=await pdf.embedFont(StandardFonts.Helvetica);
 for(const [y,cells] of [[760,["Date","Description","Amount"]],[730,["2026-11-15","Test "+tag,"-840.05"]]] as [number,string[]][]){cells.forEach((text,i)=>p.drawText(text,{x:[40,200,430][i]!,y,size:11,font}))}
 const fixtures=[
  {name:"synthetic-"+tag+".csv",mimeType:"text/csv",buffer:Buffer.from("Date,Description,Withdrawal,Deposit\n2026-11-15,Test "+tag+",840.05,\n")},
  {name:"synthetic-"+tag+".xls",mimeType:"application/vnd.ms-excel",buffer:Buffer.from(XLSX.write(book,{bookType:"xls",type:"array"}))},
  {name:"synthetic-"+tag+".xlsx",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer:Buffer.from(XLSX.write(book,{bookType:"xlsx",type:"array"}))},
  {name:"synthetic-"+tag+".pdf",mimeType:"application/pdf",buffer:Buffer.from(await pdf.save())}
 ];
 page.on("console",m=>{if(m.type()==="error"||m.text().includes("reload"))console.log("BROWSER",m.text())});
 page.on("pageerror",e=>console.log("PAGE ERROR",e.message));
 await page.goto("/#documents");
 await expect(page.getByText("Local API and database ready")).toBeVisible();
 await page.getByLabel("Choose statement files").setInputFiles(fixtures);
 await expect(page.getByText("Import batch finished.")).toBeVisible({timeout:45000});
 for(const f of fixtures)await expect(page.getByText(f.name+": ready for mapping",{exact:true})).toBeVisible();
 await expect(page.getByRole("region",{name:"Source preview"})).toContainText("Page 1");
 await expect(page.getByRole("region",{name:"Source preview"})).toContainText("840.05");
 // Reupload the same CSV and assert one saved document with this filename.
 await page.getByLabel("Choose statement files").setInputFiles(fixtures[0]!);
 await expect(page.getByText("Import batch finished.")).toBeVisible({timeout:30000});
 await expect(page.getByText(fixtures[0]!.name,{exact:true})).toHaveCount(1);
 await page.reload();await expect(page.getByText(fixtures[0]!.name,{exact:true})).toBeVisible();
});
