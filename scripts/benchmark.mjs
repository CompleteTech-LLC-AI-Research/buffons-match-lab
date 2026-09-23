import {runToCompletion} from '../src/core/experiment.js';import {DEFAULTS} from '../src/core/config.js';import fs from 'node:fs';import os from 'node:os';
const records=[];
for(const quantity of ['1','40','163','1000','1000000','10000000','1000000000','1000000000000','1e24','1e48']){
 const startRSS=process.memoryUsage().rss,t0=performance.now();const r=runToCompletion({...DEFAULTS,quantity,renderLimit:1,seed:'benchmark-v1'});
 records.push({n:r.n,backend:r.backend,crossings:r.crossings,computeMs:r.workMs,totalElapsedMs:performance.now()-t0,rate:r.rate,rateMeaning:r.rateMeaning,rssBefore:startRSS,rssAfter:process.memoryUsage().rss,actualRandomIncrements:r.draws.length});
}
const data={recordedUTC:new Date().toISOString(),node:process.version,cpu:os.cpus()[0]?.model,records,notes:['No GPU, physics, or WebGL benchmark was run.','RSS before/after is process memory, not a peak-memory profile.','Large aggregate N/second is represented population divided by computation time, NOT explicit geometric throughput.']};
fs.mkdirSync(new URL('../validation/',import.meta.url),{recursive:true});fs.writeFileSync(new URL('../validation/benchmark.json',import.meta.url),JSON.stringify(data,null,2)+'\n');console.table(records.map(r=>({N:r.n,backend:r.backend,compute_ms:r.computeMs.toFixed(3),elapsed_ms:r.totalElapsedMs.toFixed(3)})));
