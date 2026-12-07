import {useSyncExternalStore} from "react";
import {CURRENCY_EXPONENTS,type Currency} from "../shared/money";
export const palettes=[{"id":"forest","name":"Forest","description":"Natural green, original SmartSpend identity","light":["#f4f6f3","#ffffff","#174e38"],"dark":["#121a16","#19241e","#b5dcb9"]},{"id":"ocean","name":"Ocean","description":"Cool blue, crisp banking workspace","light":["#eef3f9","#ffffff","#194d87"],"dark":["#101b2a","#182638","#a8caff"]},{"id":"graphite","name":"Graphite","description":"Minimal monochrome, high clarity","light":["#f2f3f5","#ffffff","#303b48"],"dark":["#111317","#1a1e24","#d7dfe9"]},{"id":"sand","name":"Sandstone","description":"Warm paper, editorial ledger feel","light":["#f7f2e9","#fffcf5","#75451f"],"dark":["#211a15","#2c231c","#eac69a"]},{"id":"iris","name":"Iris","description":"Soft violet, modern planning desk","light":["#f4f1fa","#ffffff","#58368d"],"dark":["#1b1628","#262034","#d4baff"]}] as const;
export type Palette=typeof palettes[number]["id"];
export const fontFamilies=[["default","SmartSpend (default)"],["system","System UI"],["arial","Arial"],["verdana","Verdana"],["georgia","Georgia"],["mono","Monospace"]] as const;
export const fontSizes=[["compact","Compact (95%)"],["standard","Standard (100%)"],["large","Large (115%)"],["extra","Extra large (125%)"]] as const;
export const fontWeights=[["light","Lighter"],["standard","Standard"],["medium","Medium"],["bold","Bolder"]] as const;
export type Preferences={fontFamily:typeof fontFamilies[number][0];fontSize:typeof fontSizes[number][0];fontWeight:typeof fontWeights[number][0];palette:Palette;mode:"system"|"light"|"dark";density:"compact"|"comfortable"|"spacious";navigation:"full"|"rail"|"hamburger";currency:Currency;landing:"overview"|"transactions"|"analytics"|"documents";motion:"system"|"reduce"};
export const defaults:Preferences={fontFamily:"default",fontSize:"standard",fontWeight:"standard",palette:"forest",mode:"system",density:"comfortable",navigation:"full",currency:"INR",landing:"overview",motion:"system"};
const KEY="smartspend.preferences.v1";
export function sanitizePreferences(raw:unknown):Preferences{
 const v=raw&&typeof raw==="object"&&!Array.isArray(raw)?raw as Record<string,unknown>:{};
 const pick=<T extends string>(key:string,allowed:readonly T[],fallback:T):T=>allowed.includes(v[key] as T)?v[key] as T:fallback;
 return {fontFamily:pick("fontFamily",fontFamilies.map(x=>x[0]),defaults.fontFamily),fontSize:pick("fontSize",fontSizes.map(x=>x[0]),defaults.fontSize),fontWeight:pick("fontWeight",fontWeights.map(x=>x[0]),defaults.fontWeight),palette:pick("palette",palettes.map(p=>p.id),defaults.palette),mode:pick("mode",["system","light","dark"],defaults.mode),density:pick("density",["compact","comfortable","spacious"],defaults.density),navigation:pick("navigation",["full","rail","hamburger"],defaults.navigation),currency:pick("currency",Object.keys(CURRENCY_EXPONENTS) as Currency[],defaults.currency),landing:pick("landing",["overview","transactions","analytics","documents"],defaults.landing),motion:pick("motion",["system","reduce"],defaults.motion)};
}
function decode(s:string|null){try{return sanitizePreferences(s?JSON.parse(s):null)}catch{return {...defaults}}}
let persisted=true,initialized=false;
function read(){try{return decode(localStorage.getItem(KEY))}catch{persisted=false;return {...defaults}}}
let current=read();
const listeners=new Set<()=>void>();
export const subscribePreferences=(f:()=>void)=>{listeners.add(f);return()=>{listeners.delete(f)}};
export const getPreferences=()=>current;
export const usePreferences=()=>useSyncExternalStore(subscribePreferences,getPreferences,getPreferences);
export const preferencesSaved=()=>persisted;
export function applyPreferences(){
 const root=document.documentElement,p=current,mode=p.mode==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):p.mode;
 Object.assign(root.dataset,{palette:p.palette,mode,density:p.density,navigation:p.navigation,motion:p.motion,fontFamily:p.fontFamily,fontSize:p.fontSize,fontWeight:p.fontWeight});
 const selected=palettes.find(x=>x.id===p.palette)!;
 document.querySelector('meta[name="theme-color"]')?.setAttribute("content",selected[mode][0]);
}
function publish(){applyPreferences();listeners.forEach(f=>f())}
export function setPreferences(patch:Partial<Preferences>){current=sanitizePreferences({...current,...patch});try{localStorage.setItem(KEY,JSON.stringify(current));persisted=true}catch{persisted=false}publish()}
export function resetPreferences(){setPreferences({...defaults})}
export function initializePreferences(){if(initialized)return;initialized=true;applyPreferences();matchMedia("(prefers-color-scheme: dark)").addEventListener("change",applyPreferences);window.addEventListener("storage",e=>{if(e.key===KEY||e.key===null){current=decode(e.newValue);persisted=true;publish()}})}
