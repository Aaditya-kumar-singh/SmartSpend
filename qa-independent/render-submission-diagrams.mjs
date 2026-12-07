import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const out=path.join(import.meta.dirname,'diagrams');fs.mkdirSync(out,{recursive:true});
const inv=JSON.parse(fs.readFileSync(path.join(import.meta.dirname,'schema-source-inventory.json'),'utf8'));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const palette={ink:'#172b3c',muted:'#526575',line:'#9aabb8',blue:'#245b86',teal:'#236c67',paper:'#ffffff',bg:'#f4f7fa'};
const text=(x,y,s,size=16,weight=400,color=palette.ink,anchor='start')=>'<text x="'+x+'" y="'+y+'" font-family="Arial, sans-serif" font-size="'+size+'" font-weight="'+weight+'" fill="'+color+'" text-anchor="'+anchor+'">'+esc(s)+'</text>';
const rect=(x,y,w,h,fill='#fff',stroke='#c9d5dd',r=10)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'"/>';
const line=(x,y,X,Y,dash=false)=>'<path d="M '+x+' '+y+' L '+X+' '+Y+'" fill="none" stroke="#6c8395" stroke-width="1.8" '+(dash?'stroke-dasharray="5 4" ':'')+'marker-end="url(#arrow)"/>';
const pathLine=d=>'<path d="'+d+'" fill="none" stroke="#6c8395" stroke-width="1.8" marker-end="url(#arrow)"/>';
const page=(name,title,subtitle,w,h,body)=>{
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-labelledby="title desc"><title id="title">'+esc(title)+'</title><desc id="desc">'+esc(subtitle)+'</desc><defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill="#6c8395"/></marker></defs>'+rect(0,0,w,h,palette.paper,'none',0)+text(32,39,'SMARTSPEND  /  TECHNICAL DOCUMENTATION',12,700,palette.blue)+text(32,80,title,28,700)+text(32,110,subtitle,15,400,palette.muted)+body+'<line x1="32" y1="'+(h-38)+'" x2="'+(w-32)+'" y2="'+(h-38)+'" stroke="#dbe3e9"/>'+text(32,h-15,'Source-reviewed architecture and SQLite schema  •  2026-12-07',12,400,palette.muted)+'</svg>';
 fs.writeFileSync(path.join(out,name+'.svg'),svg);return name+'.svg';
};
const node=(x,y,w,h,title,details=[])=>rect(x,y,w,h)+text(x+16,y+25,title,17,700)+details.map((t,i)=>text(x+16,y+48+i*19,t,13,400,palette.muted)).join('');
const group=(x,y,w,h,title,sub)=>rect(x,y,w,h,palette.bg,'#c9d5dd',12)+text(x+18,y+30,title,19,700,palette.blue)+text(x+18,y+52,sub,13,400,palette.muted);
let a=group(32,140,410,650,'01 / Browser','React + Vite + TypeScript')+group(470,140,440,650,'02 / Cloudflare Worker','Hono API · same origin · Zod validation')+group(938,140,430,650,'03 / D1 database','Dedicated workspace-scoped binding');
a+=node(54,214,366,76,'Original statements',['PDF · CSV · XLS · XLSX'])+line(237,290,237,316)+node(54,316,366,95,'Browser extraction',['PDF.js · Papa Parse · SheetJS','Source rows and locators'])+line(237,411,237,438)+node(54,438,366,95,'Review and mapping',['Explicit account / date / direction','Original PDF and raw row preview'])+node(54,585,366,76,'Reports and transactions',['Versioned contributor pages'])+line(237,661,237,687)+node(54,687,366,76,'Client export',['CSV and XLSX downloads']);
a+=node(492,214,396,95,'Mode and request guards',['Public demo: fixed shared workspace','Optional private Access: JWT verification'])+line(690,309,690,338)+node(492,338,396,76,'Documents and staging',['Hash, chunks, raw quotas and discard'])+line(690,414,690,435)+node(492,435,396,95,'Ledger and reconciliation',['Normalize, approve, resolve overlaps','Transfers, refunds, reversals, gateway'])+line(690,530,690,550)+node(492,550,396,76,'Classification and review',['Rules, corrections and audit'])+line(690,626,690,647)+node(492,647,396,116,'Analytics and health',['Exact minor-unit aggregates','Scope filters, ledger version and pages','Readiness checks 29 schema objects']);
a+=node(960,214,386,95,'Original evidence',['Documents, verified chunks, import jobs','Raw transactions, source locators'])+node(960,338,386,95,'Mapping and approval',['Mapping versions, normalized rows','Approval commands, source links'])+node(960,463,386,95,'Canonical ledger',['Transactions, accounts, currencies','Categories and merchants'])+node(960,588,386,76,'Reconciliation and audit',['Links, decisions, correction commands'])+node(960,687,386,76,'Reporting and quota controls',['Derived views, workspace counters']);
a+=pathLine('M420 485 H455 V261 H492')+pathLine('M420 623 H455 V705 H492')+pathLine('M888 376 H924 V261 H960')+pathLine('M888 482 H924 V386 H960')+pathLine('M888 588 H924 V510 H960')+pathLine('M888 705 H924 V725 H960')+text(32,823,'Deployment: static SPA + /api/v1 on one Worker; two separate synthetic demo databases. Browser extraction is untrusted.',14,400,palette.muted);
const files=[page('01-architecture','System architecture','Hosted demo · parsing stays in browser · financial decisions remain explicit',1400,880,a)];
let l='';const steps=[['Reserve and upload','Preserve original bytes'],['Verify SHA-256','Reject incomplete source'],['Stage raw evidence','Validate locators and quotas'],['Map and normalize','Explicit account and balance checks'],['Review and approve','Invalid / ambiguous stays pending'],['Reconcile and classify','Retain source links; audit decisions'],['Report and export','Approved, scoped, version-checked']];
steps.forEach(([title,detail],i)=>{const y=150+i*90;l+=node(40,y,620,70,title,[detail]);if(i<steps.length-1)l+=line(350,y+70,350,y+90)});
l+=group(710,150,460,610,'Financial safeguards','Applies across the lifecycle')+node(732,220,416,84,'Exact money',['Integer minor units; decimal strings'])+node(732,328,416,84,'No double counting',['Retain both source legs; neutral transfers'])+node(732,436,416,84,'Evidence and revisions',['Immutable sources; audited commands'])+node(732,544,416,84,'Conservative categorization',['Uncertain suggestions require review'])+node(732,652,416,84,'Bounded storage',['Discard only uncommitted evidence']);
files.push(page('02-financial-lifecycle','Financial lifecycle','From original statement to reconciled, approved reporting',1200,830,l));
let d=group(32,150,1136,420,'Request admission','Checked-in configuration defaults locked; deployed demos explicitly opt in');
d+=node(55,220,300,100,'Local loopback',['APP_MODE=local','Fixed local-demo workspace'])+node(450,220,300,100,'Public HTTPS demo',['APP_MODE=demo','Exact origin; shared synthetic only'])+node(845,220,300,100,'Optional private mode',['APP_MODE=access','Verify signed Access assertion']);
d+=pathLine('M205 320 V353 H600 V380')+line(600,320,600,380)+pathLine('M995 320 V353 H600 V380')+node(450,380,300,76,'Scoped API handlers',['Mutation origin and request guard'])+line(600,456,600,480)+node(450,480,300,65,'Dedicated D1 binding',['Locked / invalid requests rejected']);
d+=text(32,605,'Public mode does not provide identity isolation; do not upload sensitive financial statements.',15,700,palette.teal);
files.push(page('03-deployment-boundary','Deployment boundary','Three explicit runtime modes; no paid AI, FX or IFSC dependency',1200,660,d));
const groups={
 'Identity and controls':['workspaces','workspace_usage','currencies','accounts','categories','merchants','parser_profiles','audit_events','idempotency_requests','classification_settings'],
 'Import and ledger':['documents','document_chunks','import_jobs','raw_transactions','staged_transactions','document_mappings','normalized_rows','ledger_approvals','transactions','transaction_sources'],
 'Reconciliation':['overlap_decisions','reconciliation_links','reversal_decisions','gateway_batches','gateway_batch_members'],
 'Classification and corrections':['classification_rules','classification_state','classification_commands','transaction_corrections','source_corrections'],
};
const assigned=new Set(Object.values(groups).flat());groups['Other schema tables']=inv.tables.filter(t=>!assigned.has(t.name)).map(t=>t.name);
let total=0,nodes=0,idx=4;
for(const [name,names] of Object.entries(groups)){
 const own=inv.tables.filter(t=>names.includes(t.name)),fks=inv.foreignKeys.filter(f=>names.includes(f.child));total+=fks.length;nodes+=own.length;
 let body=text(32,153,'ENTITY INVENTORY  /  '+own.length+' tables',15,700,palette.blue);
 own.forEach((t,i)=>{const x=32+(i%3)*445,y=170+Math.floor(i/3)*74;body+=rect(x,y,429,64,palette.bg,'#c9d5dd',7)+text(x+12,y+24,t.name,16,700)+text(x+12,y+46,'PK: '+(t.primaryKey.join(', ')||'none')+'  •  '+t.columns.length+' columns',12,400,palette.muted)});
 const start=190+Math.ceil(own.length/3)*74;
 body+=text(32,start,'DECLARED FOREIGN-KEY RELATIONSHIPS  /  '+fks.length+' edges',15,700,palette.blue)+text(32,start+24,'Parent entity',13,700,palette.muted)+text(490,start+24,'FK columns on child → referenced parent columns',13,700,palette.muted)+text(1020,start+24,'Child entity',13,700,palette.muted);
 fks.forEach((f,i)=>{const y=start+38+i*64;body+=rect(32,y,360,54,palette.bg)+text(45,y+23,f.parent,15,700)+text(45,y+42,f.optional?'0..1 parent':'1 parent',12,400,palette.muted)+line(392,y+27,1004,y+27,!f.identifying)+rect(460,y+2,490,50,'#fff','none',3)+text(470,y+20,f.from.join(', '),13,600)+text(470,y+41,'→ '+f.to.join(', '),12,400,palette.muted)+rect(1004,y,364,54,palette.bg)+text(1016,y+23,f.child,15,700)+text(1016,y+42,f.atMostOneChild?'0..1 child':'0..many children',12,400,palette.muted)});
 const h=start+38+fks.length*64+82;body+=text(32,h-55,'Solid: identifying FK. Dashed: non-identifying FK. Optionality / cardinality derived from declared schema; triggers may constrain further.',13,400,palette.muted);
 files.push(page(String(idx++).padStart(2,'0')+'-er-'+name.toLowerCase().replaceAll(' ','-'),'ER relationships — '+name,'Physical schema · repeated endpoints are the same table · grouped for readability',1400,h,body));
}
assert.equal(total,inv.foreignKeys.length);assert.equal(nodes,inv.tables.length);
fs.writeFileSync(path.join(out,'README.md'),'# Rendered technical diagrams\n\nAll SVG files open directly in a browser and remain vector-editable. Architecture diagrams reflect the deployed demo and optional private mode; ER sheets are derived from actual migration introspection. Each declared FK appears once, grouped by child entity; repeated endpoints denote the same table.\n\n'+files.map(f=>'- ['+f+']('+f+')').join('\n')+'\n\nSchema: '+nodes+' tables, '+total+' foreign keys, '+inv.migrations.length+' migrations. Reporting views and trigger constraints are described in ../database-er-draft.md.\n');
console.log(JSON.stringify({files,tables:nodes,foreignKeys:total,migrations:inv.migrations.length},null,2));
