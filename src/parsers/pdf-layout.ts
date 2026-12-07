import { rawRowSchema, MAX_ROWS, type RawRow } from "../../shared/ingestion";
type TextItem={str:string;transform:number[];width:number;height:number};
export function groupPdfPage(items:TextItem[],page:number):RawRow[]{
 const lines:{y:number;items:TextItem[]}[]=[];
 const sorted=items.filter(i=>i.str.trim()!=="").sort((a,b)=>b.transform[5]!-a.transform[5]!||a.transform[4]!-b.transform[4]!);
 for(const item of sorted){
  const y=item.transform[5]!;const last=lines.at(-1);
  if(last&&Math.abs(last.y-y)<=2.5)last.items.push(item);else lines.push({y,items:[item]});
  if(lines.length>MAX_ROWS)throw new Error("PDF row limit exceeded");
 }
 return lines.map((line,index)=>{
  line.items.sort((a,b)=>a.transform[4]!-b.transform[4]!);
  const cells:string[]=[],positions:number[]=[];let right=-Infinity;
  for(const it of line.items){
   const x=it.transform[4]!,gap=x-right;
   if(cells.length&&gap<=10){cells[cells.length-1]+=(gap>1?" ":"")+it.str.trim()}else{cells.push(it.str.trim());positions.push(x)}
   right=Math.max(right,x+it.width);
  }
  const minX=Math.min(...line.items.map(i=>i.transform[4]!)),minY=Math.min(...line.items.map(i=>i.transform[5]!));
  const maxX=Math.max(...line.items.map(i=>i.transform[4]!+i.width)),maxY=Math.max(...line.items.map(i=>i.transform[5]!+i.height));
  return rawRowSchema.parse({locator:{kind:"pdf",page,row:index+1,bbox:[minX,minY,maxX,maxY]},cells,positions,issues:[]});
 });
}
