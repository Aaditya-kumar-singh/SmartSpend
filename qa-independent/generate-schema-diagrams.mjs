// Read-only source/migration inspection; database lives entirely in memory.
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
const root=path.resolve(import.meta.dirname,'..'),out=import.meta.dirname;
const db=new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON');
const migrations=fs.readdirSync(path.join(root,'migrations')).filter(f=>f.endsWith('.sql')).sort();
for(const f of migrations)db.exec(fs.readFileSync(path.join(root,'migrations',f),'utf8'));
const objects=db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name").all();
const q=s=>'"'+s.replaceAll('"','""')+'"';
const pragma=(p,name)=>db.prepare('PRAGMA '+p+'('+q(name)+')').all();
const tables=objects.filter(o=>o.type==='table').map(t=>{
 const cols=pragma('table_info',t.name);
 const pk=cols.filter(c=>c.pk).sort((a,b)=>a.pk-b.pk).map(c=>c.name);
 const unique=pragma('index_list',t.name).filter(i=>i.unique&&!i.partial).map(i=>pragma('index_info',i.name).map(c=>c.name)).filter(a=>a.every(Boolean));
 if(pk.length)unique.push(pk);
 const groups=Map.groupBy(pragma('foreign_key_list',t.name),r=>r.id);
 return {name:t.name,columns:cols,primaryKey:pk,uniqueKeys:unique,foreignKeys:[...groups.values()].map(rs=>{
   rs.sort((a,b)=>a.seq-b.seq);const from=rs.map(r=>r.from),target=rs[0].table;
   return {parent:target,from,to:rs.map(r=>r.to),onDelete:rs[0].on_delete,onUpdate:rs[0].on_update,identifying:from.every(n=>pk.includes(n)),optional:from.some(n=>!cols.find(c=>c.name===n)?.notnull),atMostOneChild:unique.some(k=>k.length&&k.every(n=>from.includes(n)))};
 })};
});
const names=new Set(tables.map(t=>t.name));
const fk=tables.flatMap(t=>t.foreignKeys.map(f=>({...f,child:t.name})));
const integrity=db.prepare('PRAGMA integrity_check').all(),foreignKeyCheck=db.prepare('PRAGMA foreign_key_check').all();
const checks=[];
for(const r of fk){if(!names.has(r.parent))checks.push('Missing parent '+r.parent);const p=tables.find(t=>t.name===r.parent);if(p&&r.to.some(n=>n!==null&&!p.columns.some(c=>c.name===n)))checks.push('Missing target column '+r.parent);}
if(foreignKeyCheck.length||integrity.some(x=>x.integrity_check!=='ok'))checks.push('SQLite integrity or FK failure');
const groups={
 'Identity and controls':['workspaces','workspace_usage','currencies','accounts','categories','merchants','parser_profiles','audit_events','idempotency_requests','classification_settings'],
 'Import and ledger':['documents','document_chunks','import_jobs','raw_transactions','staged_transactions','document_mappings','normalized_rows','ledger_approvals','transactions','transaction_sources'],
 'Reconciliation':['overlap_decisions','reconciliation_links','reversal_decisions','gateway_batches','gateway_batch_members'],
 'Classification and corrections':['classification_rules','classification_state','classification_commands','transaction_corrections','source_corrections']
};
const assigned=new Set(Object.values(groups).flat());
const remaining=[...names].filter(n=>!assigned.has(n));if(remaining.length)groups['Other schema tables']=remaining;
const label=n=>n.toUpperCase();
const mermaid=(subset,edges)=>['erDiagram',...subset.map(n=>'  '+label(n)),...edges.map(f=>'  '+label(f.parent)+' '+(f.optional?'|o':'||')+(f.identifying?'--':'..')+(f.atMostOneChild?'o|':'o{')+' '+label(f.child)+' : "'+f.from.join(', ')+'"')].join('\n');
const fence=String.fromCharCode(96).repeat(3);
let md='# SmartSpend — physical ER diagram draft\n\nGenerated from SQLite introspection after applying '+migrations.length+' migrations to a fresh in-memory database. Every relation below is a declared FK, not an inferred join. Solid lines indicate identifying relationships (FK columns included in the child primary key); dashed lines indicate non-identifying relationships. Parent optionality follows column nullability (conservative for composite keys); child max-one follows unconditional unique key coverage; trigger-enforced constraints and partial indexes may further restrict cardinality. Logical audit entity references and reporting views are separate.\n\n';
for(const [group,arr] of Object.entries(groups)){
 const own=arr.filter(n=>names.has(n)),edges=fk.filter(f=>own.includes(f.child));
 const subset=[...new Set([...own,...edges.map(f=>f.parent)])];
 md+='## '+group+'\n\n'+fence+'mermaid\n'+mermaid(subset,edges)+'\n'+fence+'\n\n';
}
md+='## Full foreign-key inventory\n\n| Child | Columns | Parent | Columns | Delete action |\n|---|---|---|---|---|\n'+fk.map(f=>'| '+f.child+' | '+f.from.join(', ')+' | '+f.parent+' | '+f.to.join(', ')+' | '+f.onDelete+' |').join('\n')+'\n\n## Reporting views\n\n'+objects.filter(o=>o.type==='view').map(o=>'- '+o.name).join('\n')+'\n\nViews are derived queries, not independent tables. SQL, indexes, column flags and trigger definitions are retained in schema-source-inventory.json. Mermaid syntax has not been rendered or checked with an external renderer.\n';
fs.writeFileSync(path.join(out,'database-er-draft.md'),md);
fs.writeFileSync(path.join(out,'schema-source-inventory.json'),JSON.stringify({migrations,objects,tables,foreignKeys:fk,integrity,foreignKeyCheck,checks},null,2)+'\n');
console.log(JSON.stringify({migrations:migrations.length,counts:Object.fromEntries(['table','view','index','trigger'].map(t=>[t,objects.filter(o=>o.type===t).length])),foreignKeys:fk.length,tables:[...names],views:objects.filter(o=>o.type==='view').map(o=>o.name),integrity,foreignKeyViolations:foreignKeyCheck.length,checks,unassigned:remaining},null,2));
db.close();if(checks.length)process.exitCode=1;
