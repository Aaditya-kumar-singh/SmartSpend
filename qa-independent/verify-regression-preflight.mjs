import os from 'node:os';
import {statfsSync,readFileSync,existsSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {spawnSync} from 'node:child_process';
const mib=n=>Math.round(n/1048576),min=Number(process.env.QA_MIN_FREE_MIB??2048);
if(!Number.isFinite(min)||min<1024)throw Error('QA_MIN_FREE_MIB must be at least 1024');
const mem=()=>({totalMiB:mib(os.totalmem()),freeMiB:mib(os.freemem())});
const samples=[mem()];const start=performance.now();await new Promise(r=>setTimeout(r,1000));samples.push(mem());
const lagMs=Math.round(performance.now()-start-1000),disk=statfsSync('.'),freeDiskMiB=mib(disk.bavail*disk.bsize);
const tsconfig=JSON.parse(readFileSync('tsconfig.json','utf8')),vite=readFileSync('qa-independent/verify-final-browser.mjs','utf8');
const browserDynamicUrl=vite.includes('server.resolvedUrls?.local[0]');
const enough=samples.every(s=>s.freeMiB>=min)&&freeDiskMiB>=2048;
console.log(JSON.stringify({node:process.version,samples,freeDiskMiB,eventLoopDelayMs:lagMs,minFreeMiB:min,minimumDiskMiB:2048,typecheckIncludes:tsconfig.include,browserDynamicUrl,ready:enough,scope:'Read-only resource preflight; thresholds are conservative QA defaults, not vendor requirements'},null,2));
if(!enough){console.log('BLOCKED: insufficient resource headroom; no build or browser process launched.');process.exitCode=2}else if(process.argv.includes('--run')){
 // Deliberately serial; do not start the next heavy command after failure.
 const phases=[
 ['typecheck',['node_modules/typescript/bin/tsc','--noEmit','--pretty','false','--extendedDiagnostics']],
 ['unit tests',['node_modules/vitest/vitest.mjs','run','--maxWorkers=1']],
 ['isolated production build',['qa-independent/verify-isolated-build.mjs']],
 ['browser regression',['qa-independent/verify-final-browser.mjs']]
 ];
 for(const [label,args] of phases){if(mem().freeMiB<min){console.log('BLOCKED before '+label+': memory threshold');process.exitCode=2;break}if(!existsSync(args[0]))throw Error('Missing entry point: '+args[0]);console.log('RUN '+label);const r=spawnSync(process.execPath,args,{stdio:'inherit',windowsHide:true,env:{...process.env,CI:'true'}});console.log('RESULT '+label+': '+JSON.stringify({exit:r.status,signal:r.signal,error:r.error?.code??null}));if(r.status!==0){process.exitCode=r.status??1;break}}
}else console.log('Preflight passed. Run phases individually or use --run with a command runner that allows full completion.');
