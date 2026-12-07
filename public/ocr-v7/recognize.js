// A dedicated supervisor owns the recognition worker, including during initialization.
importScripts("/ocr-v7/tesseract.min.js");
let engine;
const root=self.location.origin+"/ocr-v7";
self.onmessage=async({data})=>{
 try{
  if(!engine){
   engine=await Tesseract.createWorker("eng",Tesseract.OEM.LSTM_ONLY,{workerPath:root+"/worker.min.js",corePath:root,langPath:root,workerBlobURL:false,gzip:true,cacheMethod:"none",legacyCore:false,legacyLang:false,logger:m=>self.postMessage({kind:"progress",status:m.status,progress:m.progress}),errorHandler:()=>self.postMessage({kind:"error"})});
   await engine.setParameters({tessedit_pageseg_mode:Tesseract.PSM.SPARSE_TEXT,user_defined_dpi:"216"});
  }
  const {data:result}=await engine.recognize(data.image,{}, {blocks:true,text:false});
  const words=(result.blocks??[]).flatMap(b=>b.paragraphs.flatMap(p=>p.lines.flatMap(l=>l.words.map(w=>({text:w.text,confidence:w.confidence,bbox:w.bbox})))));
  self.postMessage({kind:"result",words});
 }catch{self.postMessage({kind:"error"})}
};
