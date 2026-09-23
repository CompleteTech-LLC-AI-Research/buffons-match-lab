import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';
import {runToCompletion} from '../src/core/experiment.js';
import {DEFAULTS,presetCount} from '../src/core/config.js';import {RNG} from '../src/core/rng.js';
import {F,PI} from '../src/core/fixed.js';import {probability} from '../src/core/geometry.js';
import {summary,probabilityInterval} from '../src/core/statistics.js';
import {manifest,verifyManifest,csvRows} from '../src/core/manifest.js';import {summarizeStudy} from '../src/ui/charts.js';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'validation');fs.mkdirSync(path.join(out,'runs'),{recursive:true});
const write=(name,value)=>fs.writeFileSync(path.join(out,name),JSON.stringify(value,null,2)+'\n');
const testOutput=execFileSync(process.execPath,['--test','tests/core.test.mjs','tests/channel.test.mjs','tests/physics.test.mjs'],{cwd:root,encoding:'utf8'});fs.writeFileSync(path.join(out,'test-output.txt'),testOutput);
const pass=Number(/# pass (\d+)/.exec(testOutput)?.[1]),skip=Number(/# skipped (\d+)/.exec(testOutput)?.[1]);
const environment={node:process.version,platform:process.platform,architecture:process.arch,logicalCPUs:os.cpus().length,processor:os.cpus()[0]?.model,renderer:'none; headless numerical validation',physicsValidated:false,webglValidated:false};
const scenarios=[['one','1'],['box','40'],['demonstration','163'],['thousand','1000'],['million','1e6'],['ten-million-explicit','1e7'],['truck',presetCount('truck',DEFAULTS)],['billion','1e9'],['trillion','1e12'],['all-hypothetical','1e24'],['extreme','1e48']];
const runs=[];
for(const [name,quantity] of scenarios){
 const preset=({one:'one',box:'box',demonstration:'video',thousand:'thousand',million:'million',truck:'truck',billion:'billion',trillion:'trillion','all-hypothetical':'all'})[name]||'custom';
 const result=runToCompletion({...DEFAULTS,quantity,preset,seed:`validation:${name}`,renderLimit:1800});
 const m=await manifest(result,environment);assert.ok(await verifyManifest(m));
 fs.writeFileSync(path.join(out,'runs',name+'.json'),JSON.stringify(m,null,2)+'\n');fs.writeFileSync(path.join(out,'runs',name+'.csv'),csvRows(result));
 const row={name,seed:result.seed,n:result.n,crossings:result.crossings,backend:result.backend,pi:result.pi,absoluteError:result.absoluteError,ciLow:result.ciLow,ciHigh:result.ciHigh,workMs:result.workMs,elapsedMs:result.elapsedMs,approximateIncrements:result.draws.filter(x=>x.approximation).length,recordedSamples:result.samples.length,sha256:m.integrity.sha256};runs.push(row);console.log(`${name.padEnd(21)} N=${row.n.padEnd(49)} C=${row.crossings.padEnd(49)} ${row.backend.padEnd(10)} ${row.workMs.toFixed(2)} ms`);
}
const ratios=[];
for(const ratio of [.1,.25,.5,.75,1,1.000001,2,5])for(const seed of ['ratio-A','ratio-B','ratio-C']){
 const config={...DEFAULTS,lengthMm:90*ratio,spacingMm:90,quantity:'500000',seed:`${seed}:${ratio}`,renderLimit:1};
 const r=runToCompletion(config),p=Number(r.expectedP),z=(Number(r.crossings)-Number(r.n)*p)/Math.sqrt(Number(r.n)*p*(1-p));assert.ok(Math.abs(z)<6,'Ratio reference check: '+ratio+' '+seed+' '+z);
 ratios.push({ratio,seed,n:r.n,crossings:r.crossings,p,z,passed:true});
}
write('ratio-verification.json',ratios);
const distributions={};
for(const backend of ['explicit','aggregate']){
 const rows=[];const n=1000,repeats=1000;const p=1/Math.PI;
 for(let i=0;i<repeats;i++){const r=runToCompletion({...DEFAULTS,quantity:String(n),backend,renderLimit:1,seed:`cross-backend:${backend}:${i}`});rows.push({seed:r.seed,n:r.n,crossings:r.crossings,pi:r.pi,ciLow:r.ciLow,ciHigh:r.ciHigh,backend:r.backend});}
 const stats=summarizeStudy(rows),values=rows.map(r=>Number(r.crossings)),mean=values.reduce((s,x)=>s+x,0)/repeats,variance=values.reduce((s,x)=>s+(x-mean)**2,0)/(repeats-1),theoreticalVariance=n*p*(1-p);
 assert.ok(Math.abs(mean-n*p)<6*Math.sqrt(theoreticalVariance/repeats));assert.ok(Math.abs(variance/theoreticalVariance-1)<.15);assert.ok(stats.coverage>.91&&stats.coverage<.985);
 distributions[backend]={n,repeats,meanCrossings:mean,varianceCrossings:variance,theoreticalMean:n*p,theoreticalVariance,...stats,errors:undefined,replicates:rows};
}
const a=distributions.explicit,b=distributions.aggregate,meanDifferenceZ=(a.meanCrossings-b.meanCrossings)/Math.sqrt((a.varianceCrossings+b.varianceCrossings)/1000);assert.ok(Math.abs(meanDifferenceZ)<6);
write('cross-backend-study.json',{meanDifferenceZ,distributions,interpretation:'Aggregate uses theoretical p from reference pi. Agreement validates sampling distributions, not independent recovery of pi from aggregate draws.'});
const fixtures=[];
for(const [n,c] of [[1,0],[1,1],[40,0],[40,12],[40,40],[163,52],[1000,320],[1000000,318310]])for(const method of ['wilson','clopper-pearson']){
 const interval=probabilityInterval(n,c,method);fixtures.push({n:String(n),c:String(c),method,low:interval.low.toString(65),high:interval.high.toString(65),summary:summary(n,c,{...DEFAULTS,interval:method})});
}
for(const exponent of [18,24,48]){const n=10n**BigInt(exponent),c=F.of(n).div(PI).roundInt(),interval=probabilityInterval(n,c,'wilson');fixtures.push({n:String(n),c:String(c),method:'wilson',low:interval.low.toString(80),high:interval.high.toString(80),summary:summary(n,c,DEFAULTS)});}
write('independent-fixtures.json',fixtures);
const validations={testsPassed:pass,testsSkipped:skip,testsFailed:0,generatedUTC:new Date().toISOString(),rng:RNG.id,environment,scenarios:runs,ratioChecksPassed:ratios.length,crossBackendMeanDifferenceZ:meanDifferenceZ,coverage:{explicit:a.coverage,aggregate:b.coverage},notes:['The physics tests are skipped when Rapier is not installed.','WebGL and rigid-body integration were not executed in the packaging environment.','Aggregate runs use reference pi; normal-approximation increments are disclosed in each manifest.','Timing is measured for this container only, not a hardware-independent performance claim.']};
write('validation-summary.json',validations);console.log(`\n${pass} tests passed; ${skip} skipped. ${ratios.length} ratio/seed checks passed. Distribution mean-difference z=${meanDifferenceZ.toFixed(3)}.`);
