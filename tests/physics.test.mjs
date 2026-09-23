import test from 'node:test';import assert from 'node:assert/strict';
let available=true;try{import.meta.resolve('@dimforge/rapier3d-compat');}catch{available=false;}
const skip=available?false:'Pinned Rapier dependency is not installed; physics integration NOT validated.';

test('Rapier: more than 1,000 real bodies are created and stepped without truncation',{skip},async()=>{
 const {PhysicsExperiment}=await import('../src/physics/rapier.js');
 const e=await PhysicsExperiment.create({quantity:'1200',renderLimit:1,throwPattern:'gentle',angularSpeed:0,lateralSpeed:0});
 try {
  const before=e.snapshot();assert.equal(before.goal,'1200');assert.equal(before.attempted,'1200');
  assert.equal(e.world.bodies.len(),1202);assert.equal(before.samples.length,1200);
  e.advance(2);const after=e.snapshot();
  assert.equal(after.samples.length,1200);assert.equal(after.backend,'physics');
  assert.ok(after.samples.every((body,i)=>body.massKg>0&&body.y<before.samples[i].y));
 } finally { e.dispose(); }
});
test('Rapier: a real match falls, has mass, settles and is measured only after rest',{skip},async()=>{
 const {PhysicsExperiment}=await import('../src/physics/rapier.js');
 const e=await PhysicsExperiment.create({quantity:'1',dropHeightMm:50,angularSpeed:1,lateralSpeed:0,throwPattern:'gentle'});
 const initial=e.snapshot();assert.equal(initial.n,'0');assert.equal(initial.samples.length,1);
 assert.ok(initial.samples[0].massKg>0);
 const startY=initial.samples[0].y;e.advance(20);assert.ok(e.snapshot().samples[0].y<startY);
 while(!e.done)e.advance(240);
 const r=e.snapshot();assert.equal(r.timedOut,false);assert.equal(r.n,'1');assert.ok(r.samples[0].settled);assert.ok(r.samples[0].y>-.01);e.dispose();
});
test('Rapier: two same-seed, same-runtime drops give the same final crossing count',{skip},async()=>{
 const {PhysicsExperiment}=await import('../src/physics/rapier.js');const out=[];
 for(let k=0;k<2;k++){const e=await PhysicsExperiment.create({quantity:'10',dropHeightMm:60,angularSpeed:2,seed:'physics-test'});while(!e.done)e.advance(240);out.push(e.snapshot().crossings);e.dispose();}
 assert.equal(out[0],out[1]);
});
