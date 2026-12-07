import {simpleCaseGroups} from "./unicode-case-data";
const classes=new Map<number,string>();
for(const group of simpleCaseGroups){
 const pattern="["+String.fromCodePoint(...group)+"]";
 for(const cp of group)classes.set(cp,pattern);
}
// SQLite GLOB is case-sensitive and uses code point character classes. Only the
// outer * are wildcards; user-supplied *, ?, [ are quoted as literal characters.
// Unicode simple folding is locale-independent; it does not normalize accents
// or expand one code point into several (e.g. ß does not match ss).
export function literalCaseGlob(query:string):string{
 return "*"+Array.from(query,ch=>classes.get(ch.codePointAt(0)!)??(ch==="*"?"[*]":ch==="?"?"[?]":ch==="["?"[[]":ch)).join("")+"*";
}
