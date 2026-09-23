import test from 'node:test';import assert from 'node:assert/strict';
import {LocalCompute} from '../src/core/local-worker.js';import {runToCompletion} from '../src/core/experiment.js';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function until(predicate,timeout=4000){const start=performance.now();return new Promise((resolve,reject)=>{function tick(){if(predicate())return resolve();if(performance.now()-start>timeout)return reject(new Error('Channel wait timed out'));setTimeout(tick,5);}tick();});}
test('cooperative channel executes real trials and reports zero dedicated workers',async()=>{
 const config={quantity:'10000',seed:'channel-run',renderLimit:1};const expected=runToCompletion(config);const w=new LocalCompute();let result=null;w.onmessage=({data})=>{if(data.type==='progress')result=data.payload;};w.postMessage({type:'start',config});await until(()=>result?.done);assert.equal(result.crossings,expected.crossings);assert.equal(result.workers,0);w.terminate();
});
test('pause/resume and cancellation do not silently finish or change deterministic outcomes',async()=>{
 const config={quantity:'20000',seed:'channel-pause',renderLimit:1,batchSize:100};const expected=runToCompletion(config);const w=new LocalCompute();let result=null,cancelled=false;
 w.onmessage=({data})=>{if(data.type==='progress')result=data.payload;if(data.type==='cancelled')cancelled=true;};w.postMessage({type:'start',config});await until(()=>result);w.postMessage({type:'pause'});await sleep(20);const n=result.n;await sleep(25);assert.equal(result.n,n);assert.equal(result.done,false);w.postMessage({type:'resume'});await until(()=>result.done);assert.equal(result.crossings,expected.crossings);
 w.postMessage({type:'start',config:{...config,quantity:'1000000000',backend:'explicit'}});await sleep(10);w.postMessage({type:'cancel'});await until(()=>cancelled);w.terminate();
});
test('study channel returns requested independent seeded replicates',async()=>{
 const w=new LocalCompute();let rows;w.onmessage=({data})=>{if(data.type==='study')rows=data.payload;};w.postMessage({type:'study',config:{quantity:'163',seed:'channel-study',renderLimit:1},repetitions:12});await until(()=>rows);assert.equal(rows.length,12);assert.equal(new Set(rows.map(r=>r.seed)).size,12);assert.ok(new Set(rows.map(r=>r.crossings)).size>1);w.terminate();
});
