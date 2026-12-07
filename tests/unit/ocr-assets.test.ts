import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {expect,it} from "vitest";
// The deployed browser assets must match the exact integrity-pinned npm dependencies.
const files=[
 ["tesseract.min.js","tesseract.js/dist/tesseract.min.js","000c27d9cd0def655f77b36c72a389c0ab13793aa31cb4d7aab56d09c0afbc7e"],
 ["worker.min.js","tesseract.js/dist/worker.min.js","576b7df7e3393e137e51849357c9adb53fe7ac1bb69bfa06cf3d61520f182c6d"],
 ["tesseract-core-lstm.wasm.js","tesseract.js-core/tesseract-core-lstm.wasm.js","eef5f8b2f8e20e150680b20adaec4a60babafee3adbe8a94583c81fee46e8680"],
 ["tesseract-core-simd-lstm.wasm.js","tesseract.js-core/tesseract-core-simd-lstm.wasm.js","c58b46a4c796c0b8afccf77591d5b875b6896b45d402bbce8caa6f5362447b38"],
 ["tesseract-core-relaxedsimd-lstm.wasm.js","tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js","861a536cf9ef8e63cb644d57bab39c388f37f7d6b6f60024b741c5f6b39a59b3"],
 ["eng.traineddata.gz","@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz","45b4cb346724ac1774f1c36f42f182b887bcdb28ebE63E6FFF90AC41F3FCFF91".toLowerCase()]
] as const;
const sha=(bytes:Buffer)=>createHash("sha256").update(bytes).digest("hex");
it.each(files)("verifies pinned local OCR asset %s",(file,pkg,digest)=>{
 const deployed=readFileSync("public/ocr-v7/"+file),installed=readFileSync("node_modules/"+pkg);
 expect(sha(deployed)).toBe(digest);expect(sha(installed)).toBe(digest);
 expect(deployed.length).toBeLessThan(25*1024*1024);
});
