import {currencyExponent,formatMinor,MAX_AGGREGATE_MINOR,parseMinor} from "./money";
export type Budget={month:string;currency:string;limit:string};
export type Goal={id:string;name:string;currency:string;target:string;saved:string;due:string};
export type Plan={budgets:Budget[];goals:Goal[]};
export const emptyPlan=():Plan=>({budgets:[],goals:[]});
export function monthRange(month:string){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error("Invalid month");const [y,m]=month.split("-").map(Number);const last=new Date(Date.UTC(y!,m!,0)).getUTCDate();return {from:month+"-01",to:month+"-"+String(last).padStart(2,"0")}}
export function budgetValue(month:string,currency:string,limit:string):Budget{monthRange(month);const amount=parseMinor(limit,currency);if(amount<=0n)throw Error("Budget must be positive");return {month,currency,limit:formatMinor(amount,currency)}}
export function goalValue(goal:Goal):Goal{
 const name=goal.name.trim();if(!name||name.length>80||/[\u0000-\u001f\u007f]/.test(name))throw Error("Enter a goal name (1–80 characters)");
 if(!/^[a-f0-9-]{36}$/.test(goal.id))throw Error("Invalid goal ID");
 const target=parseMinor(goal.target,goal.currency),saved=parseMinor(goal.saved,goal.currency);
 if(target<=0n||saved<0n)throw Error("Target must be positive and saved amount non-negative");
 if(goal.due&&(!/^\d{4}-\d{2}-\d{2}$/.test(goal.due)||!Number.isFinite(Date.parse(goal.due))||new Date(goal.due).toISOString().slice(0,10)!==goal.due))throw Error("Invalid target date");
 return {...goal,name,target:formatMinor(target,goal.currency),saved:formatMinor(saved,goal.currency)};
}
export function parsePlan(input:unknown):Plan{
 if(!input||typeof input!=="object"||!Array.isArray((input as Plan).budgets)||!Array.isArray((input as Plan).goals))throw Error("Invalid saved plan");
 const p=input as Plan;if(p.budgets.length>120||p.goals.length>50)throw Error("Plan limit exceeded");
 const budgets=p.budgets.map(b=>budgetValue(b.month,b.currency,b.limit)),goals=p.goals.map(goalValue);
 if(new Set(budgets.map(b=>b.month+":"+b.currency)).size!==budgets.length||new Set(goals.map(g=>g.id)).size!==goals.length)throw Error("Duplicate plan entries");
 return {budgets,goals};
}
function reportMinor(value:string,currency:string){
 const e=currencyExponent(currency);if(!/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)||value.length>32)throw Error("Invalid report total");
 const neg=value.startsWith("-"),[w,f=""]=(neg?value.slice(1):value).split(".");if(f.length>e)throw Error("Invalid report precision");const n=BigInt(w!+f.padEnd(e,"0"));if(n>MAX_AGGREGATE_MINOR)throw Error("Report exceeds limit");return neg?-n:n;
}
export function budgetProgress(b:Budget,expense:string){const limit=parseMinor(b.limit,b.currency),spent=reportMinor(expense,b.currency);return {spent:formatMinor(spent,b.currency),remaining:formatMinor(limit-spent,b.currency),percent:Number((spent*10000n)/limit)/100,over:spent>limit}}
export function goalProgress(g:Goal){const target=parseMinor(g.target,g.currency),saved=parseMinor(g.saved,g.currency);return {remaining:formatMinor(saved>=target?0n:target-saved,g.currency),percent:Number(saved*10000n/target)/100,complete:saved>=target}}
