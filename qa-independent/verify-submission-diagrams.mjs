import {chromium} from '@playwright/test';
import {readdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
const dir=path.join(import.meta.dirname,'diagrams'),files=readdirSync(dir).filter(f=>f.endsWith('.svg')).sort(),checks=[];
const browser=await chromium.launch({channel:'chrome',headless:true});
try{const p=await browser.newPage({viewport:{width:1440,height:900}});for(const f of files){await p.goto(pathToFileURL(path.join(dir,f)).href);const info=await p.evaluate(()=>{const root=document.documentElement,b=root.viewBox.baseVal;const outside=[...root.querySelectorAll('text')].filter(e=>{const r=e.getBBox();return r.x<0||r.y<0||r.x+r.width>b.width||r.y+r.height>b.height}).map(e=>e.textContent);return {width:b.width,height:b.height,textNodes:root.querySelectorAll('text').length,outside,valid:root.localName==='svg'&&!!root.querySelector('title')&&!!root.querySelector('desc')&&!!root.querySelector('path')}});checks.push({file:f,...info,pass:info.valid&&!info.outside.length});}await p.close()}finally{await browser.close()}
const result={checks,passed:checks.filter(c=>c.pass).length,total:files.length,scope:'Actual Chrome rendering of source-derived SVG documents; viewport text bounds and SVG validity, not formal visual accessibility certification.'};writeFileSync(path.join(import.meta.dirname,'diagram-render-verification.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));assert.equal(files.length,8);assert.equal(result.passed,8);
