import test from 'node:test';
import assert from 'node:assert/strict';
import {LocalCompute} from '../src/core/local-worker.js';
import {runToCompletion} from '../src/core/experiment.js';

function cooperativeWorker(t) {
 const pending = [];
 t.mock.method(globalThis, 'setTimeout', callback => pending.push(callback));
 const worker = new LocalCompute();
 t.after(() => worker.terminate());

 function flush() {
  for (let i = 0; pending.length && i < 1000; i++) pending.shift()();
  assert.equal(pending.length, 0, 'cooperative worker should reach an idle state');
 }

 return {worker, flush};
}

test('cooperative worker pauses, resumes deterministic trials and cancels pending work', t => {
 const config = {quantity:'1200', seed:'channel-pause', renderLimit:1, batchSize:100};
 const expected = runToCompletion(config);
 const {worker, flush} = cooperativeWorker(t);
 const messages = [];
 let nextCommand = 'pause';

 worker.onmessage = ({data}) => {
  messages.push(data);
  if (data.type === 'progress' && nextCommand) {
   const type = nextCommand;
   nextCommand = null;
   worker.postMessage({type});
  }
 };

 worker.postMessage({type:'start', config});
 assert.equal(messages.length, 0, 'progress is delivered asynchronously');
 flush();
 assert.deepEqual(messages.map(m => m.type), ['progress']);
 assert.equal(messages[0].payload.done, false);

 worker.postMessage({type:'resume'});
 flush();
 const finished = messages.at(-1).payload;
 assert.equal(finished.done, true);
 assert.equal(finished.workers, 0);
 assert.equal(finished.n, expected.n);
 assert.equal(finished.crossings, expected.crossings);

 messages.length = 0;
 nextCommand = 'cancel';
 worker.postMessage({type:'start', config});
 flush();
 assert.deepEqual(messages.map(m => m.type), ['progress', 'cancelled']);
 assert.equal(messages[1].payload.n, messages[0].payload.n);
 assert.equal(messages[1].payload.cancelled, true);
 assert.equal(messages[1].payload.done, false);
});

test('study channel returns requested independent seeded replicates', t => {
 const {worker, flush} = cooperativeWorker(t);
 let rows;
 worker.onmessage = ({data}) => {
  if (data.type === 'study') rows = data.payload;
 };
 worker.postMessage({type:'study', config:{quantity:'163', seed:'channel-study', renderLimit:1}, repetitions:12});
 flush();

 assert.equal(rows?.length, 12);
 assert.equal(new Set(rows.map(r => r.seed)).size, 12);
 assert.ok(new Set(rows.map(r => r.crossings)).size > 1);
});
