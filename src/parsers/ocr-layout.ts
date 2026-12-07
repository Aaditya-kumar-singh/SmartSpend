import {MAX_ROWS,rawRowSchema,type RawRow} from "../../shared/ingestion";
export type OcrWord={text:string;confidence:number;bbox:{x0:number;y0:number;x1:number;y1:number}};
export const OCR_MIN_WORD_CONFIDENCE=90;
export const OCR_MAX_WORDS=50000;
// Coordinates are from the rendered, upright PDF page, in top-left pixel space.
// Keep every recognized word; ambiguous geometry stays reviewable, never repaired by guessing.
export function ocrWordsToRows(words:readonly OcrWord[],page:number,scale:number,height:number):RawRow[]{
 if(!Number.isFinite(scale)||scale<=0||!Number.isFinite(height)||height<=0||words.length>OCR_MAX_WORDS)throw Error("OCR geometry or word limit exceeded");
 const valid=words.filter(w=>w.text.trim()!=="");
 for(const w of valid){const {x0,y0,x1,y1}=w.bbox;if(![x0,y0,x1,y1,w.confidence].every(Number.isFinite)||x0<0||y0<0||x1<=x0||y1<=y0||y1>height+1||w.confidence<0||w.confidence>100)throw Error("Invalid OCR word evidence")}
 const center=(w:OcrWord)=>(w.bbox.y0+w.bbox.y1)/2;
 const lines:{center:number;height:number;words:OcrWord[]}[]=[];
 for(const word of [...valid].sort((a,b)=>center(a)-center(b)||a.bbox.x0-b.bbox.x0)){
  const h=word.bbox.y1-word.bbox.y0,last=lines.at(-1);
  if(last&&Math.abs(center(word)-last.center)<=Math.min(last.height,h)*.45)last.words.push(word);
  else lines.push({center:center(word),height:h,words:[word]});
  if(lines.length>MAX_ROWS)throw Error("OCR row limit exceeded");
 }
 return lines.map((line,i)=>{
  const sorted=line.words.sort((a,b)=>a.bbox.x0-b.bbox.x0);
  const cells:string[]=[],positions:number[]=[];let right=-Infinity,overlap=false;
  for(const w of sorted){
   const gap=(w.bbox.x0-right)/scale;
   if(gap<-.8)overlap=true;
   if(cells.length&&gap<=10)cells[cells.length-1]+=" "+w.text.trim();
   else{cells.push(w.text.trim());positions.push(w.bbox.x0/scale)}
   right=Math.max(right,w.bbox.x1);
  }
  const confidence=Math.floor(Math.min(...sorted.map(w=>w.confidence))*10)/10;
  const issues=["OCR source: minimum word confidence "+confidence.toFixed(1)+"%"];
  if(confidence<OCR_MIN_WORD_CONFIDENCE)issues.push("OCR low confidence: compare every field with original");
  if(overlap)issues.push("OCR overlapping words: column geometry needs review");
  const minX=Math.min(...sorted.map(w=>w.bbox.x0))/scale,maxX=Math.max(...sorted.map(w=>w.bbox.x1))/scale;
  const minY=(height-Math.max(...sorted.map(w=>w.bbox.y1)))/scale,maxY=(height-Math.min(...sorted.map(w=>w.bbox.y0)))/scale;
  return rawRowSchema.parse({locator:{kind:"pdf",page,row:i+1,bbox:[minX,minY,maxX,maxY]},cells,positions,issues});
 });
}
