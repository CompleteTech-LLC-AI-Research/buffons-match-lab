import test from 'node:test';
import assert from 'node:assert/strict';
import {F,isqrt,PI} from '../src/core/fixed.js';
import {RNG} from '../src/core/rng.js';
import {DEFAULTS,parseCount,validateConfig,presetCount,chooseBackend} from '../src/core/config.js';
import {probability,segmentCrosses,coefficient,trial,quaternionAxis,measuredCrossing} from '../src/core/geometry.js';
import {summary,probabilityInterval,betaQuantile,anytimeInterval,challengeSatisfied} from '../src/core/statistics.js';
import {binomial,aggregateDraw} from '../src/core/sampling.js';
import {Experiment,runToCompletion} from '../src/core/experiment.js';
import {manifest,verifyManifest,canonicalJSON} from '../src/core/manifest.js';
const close=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b} (tol ${tol})`);
test('arbitrary integer parsing preserves > 2^53 and fractional scientific notation',()=>{
 for(const s of ['1','1e9','1e24','1e48','9007199254740993'])assert.equal(parseCount(s).toString(),s.includes('e')?(10n**BigInt(s.split('e')[1])).toString():s);
 assert.equal(parseCount('1.5e3'),1500n);assert.equal(parseCount('24,000,000'),24000000n);
 for(const s of ['0','-1','NaN','Infinity','1.2','1e49','2e1000000','4x'])assert.throws(()=>parseCount(s));
});
test('fixed point arithmetic, roots, and cancellation at 1e48',()=>{
 assert.equal(isqrt(10000n),100n);assert.equal(isqrt(9999n),99n);
 assert.equal(F.of('1e48').add('0.000001').sub('1e48').toString(), '0.000001');
 close(F.of(2).sqrt().toNumber(),Math.sqrt(2));assert.equal(F.of(3).div(2).toString(),'1.5');
 assert.equal(F.of('-0.6').roundInt(),-1n);assert.throws(()=>F.of(1).div(0));
});
test('packaging assumptions are exact and configurable',()=>{
 assert.equal(presetCount('truck',DEFAULTS),'8000000');assert.equal(presetCount('fleet',DEFAULTS),'80000000');
 assert.equal(presetCount('box',{...DEFAULTS,matchesPerBox:'37'}),'37');
});
test('configuration rejects silent backend misuse',()=>{
 assert.equal(chooseBackend(validateConfig({quantity:'1e24'})),'aggregate');
 assert.throws(()=>chooseBackend(validateConfig({quantity:'1e24',boundary:'finite'})));
 for(const quantity of ['1001','10000','1000000','9007199254740991']) {
  const c=validateConfig({quantity,mode:'physics'});
  assert.equal(c.quantity,quantity);assert.equal(chooseBackend(c),'physics');
 }
 assert.throws(()=>validateConfig({quantity:'9007199254740992',mode:'physics'}),/exactly representable/);
 assert.throws(()=>chooseBackend(validateConfig({lengthMm:180,spacingMm:90,quantity:'1e24'})));
 assert.throws(()=>validateConfig({lengthMm:1}));
});
test('classical and extended analytical coefficients',()=>{
 close(probability(45,90).toNumber(),1/Math.PI,1e-15);
 for(const r of [.1,.25,.5,.75,1])close(probability(r,1).toNumber(),2*r/Math.PI,1e-15);
 close(coefficient(2,1).toNumber(),2*(2-Math.sqrt(3)+Math.acos(.5)),1e-14);
 close(probability(1.000001,1).toNumber(),2*(1.000001-Math.sqrt(1.000001**2-1)+Math.acos(1/1.000001))/Math.PI,1e-11);
 assert.ok(probability(1000,1).toNumber()<1);
});
test('deterministic endpoint and multiple-line geometry',()=>{
 assert.equal(segmentCrosses(.2,.2,1),false);assert.equal(segmentCrosses(-.1,.1,1),true);
 assert.equal(segmentCrosses(.1,1,1),true);assert.equal(segmentCrosses(.2,.8,1),false);
 assert.equal(segmentCrosses(-2.1,-1.9,1),true);assert.equal(segmentCrosses(.1,4.1,1),true);
 assert.equal(segmentCrosses(.01,.02,1,.04),true);
});
test('physical shape and projected stripe rules are distinct',()=>{
 const q={x:0,y:Math.SQRT1_2,z:0,w:Math.SQRT1_2};const center={x:.001,y:0,z:0};
 assert.equal(measuredCrossing(center,q,{...DEFAULTS,crossing:'centerline'}),false);
 assert.equal(measuredCrossing(center,q,{...DEFAULTS,crossing:'physical'}),true);
 const s=trial(new RNG('axis'),DEFAULTS,0),a=quaternionAxis({x:0,y:Math.sin((s.theta-Math.PI/2)/2),z:0,w:Math.cos((s.theta-Math.PI/2)/2)});
 close(a.x,Math.sin(s.theta));close(a.z,Math.cos(s.theta));
});
test('RNG repeatability, independent domains, bounded uniforms',()=>{
 const a=new RNG('test'),b=new RNG('test'),v=new RNG('test','visual');let different=0;
 for(let i=0;i<10000;i++){const x=a.uint32();assert.equal(x,b.uint32());different+=x!==v.uint32();}
 assert.ok(different>9990);const r=new RNG('u');for(let i=0;i<1000;i++){const x=r.uniform();assert.ok(x>0&&x<1);}
});
test('uniform quaternion axis second moments',()=>{
 const r=new RNG('rotations');const s=[0,0,0];const n=30000;
 for(let i=0;i<n;i++){const q=r.quaternion(),v=quaternionAxis(q);close(q.x*q.x+q.y*q.y+q.z*q.z+q.w*q.w,1);s[0]+=v.x*v.x;s[1]+=v.y*v.y;s[2]+=v.z*v.z;}
 for(const v of s)close(v/n,1/3,.009);
});
test('163/52 is not rounded internally and zero crossings are unbounded',()=>{
 close(Number(summary(163,52,DEFAULTS).pi),163/52,1e-14);
 const s=summary(40,0,DEFAULTS);assert.equal(s.pi,null);assert.equal(s.ciHigh,null);assert.equal(s.ciUpperUnbounded,true);assert.ok(Number(s.ciLow)>0);
 const empty=summary(0,0,DEFAULTS);assert.equal(empty.pi,null);assert.equal(empty.ciLow,null);
 assert.throws(()=>summary(2,3,DEFAULTS));
});
test('Wilson interval references and CP endpoint limits',()=>{
 const w=probabilityInterval(40,12);close(w.low.toNumber(),.18074845,1e-7);close(w.high.toNumber(),.45430019,1e-7);
 close(betaQuantile(.025,1,40),1-.975**(1/40),1e-12);
 const cp=probabilityInterval(40,0,'clopper-pearson');close(cp.high.toNumber(),1-.025**(1/40),1e-12);assert.equal(cp.low.raw,0n);
 assert.throws(()=>probabilityInterval(1000001,300000,'clopper-pearson'));
});
test('high-count Wilson interval stays nonzero well beyond double precision',()=>{
 const n=10n**48n,c=F.of(n).div(PI).roundInt(),s=summary(n,c,DEFAULTS);
 assert.ok(F.of(s.ciHigh).sub(s.ciLow).raw>0n);assert.ok(F.of(s.ciHigh).sub(s.ciLow).toNumber()<1e-22);
 assert.ok(F.of(s.ciLow).raw<PI.raw&&F.of(s.ciHigh).raw>PI.raw);
});
test('anytime confidence interval is wider and cannot stop from lucky point alone',()=>{
 const w=probabilityInterval(163,52),h=anytimeInterval(163,52);
 assert.ok(h.low.raw<w.low.raw);assert.ok(h.high.raw>w.high.raw);
 const s=summary(163,52,DEFAULTS,{anytime:true});assert.equal(challengeSatisfied(s,.01),false);
});
test('binomial sampler endpoints and finite-support invariants',()=>{
 const rng=new RNG('bin');assert.equal(binomial(1000,0,rng),0);assert.equal(binomial(1000,1,rng),1000);
 for(const n of [1,40,163,10000,1e9])for(const p of [1e-6,.01,.3,.9,.99999]){const x=binomial(n,p,rng);assert.ok(Number.isInteger(x)&&x>=0&&x<=n);}
});
test('binomial exact algorithm replicated mean and variance across regimes',()=>{
 for(const [n,p,reps] of [[40,.3,5000],[1000,.01,5000],[10000,.32,4000],[1e9,.3,2000]]){
  const r=new RNG(`moments:${n}`);let mean=0,m2=0;
  for(let i=1;i<=reps;i++){const x=binomial(n,p,r),d=x-mean;mean+=d/i;m2+=d*(x-mean);}
  const variance=n*p*(1-p);close(mean,n*p,6*Math.sqrt(variance/reps));close(m2/(reps-1),variance,.10*variance);
 }
});
test('aggregate count is a genuine random integer, with approximation disclosed',()=>{
 const r=new RNG('massive');const draws=Array.from({length:10},()=>aggregateDraw(10n**48n,DEFAULTS,r));
 assert.ok(draws.every(x=>x.approximation&&x.crossings>0n&&x.crossings<10n**48n));
 assert.ok(new Set(draws.map(x=>x.crossings.toString())).size>1);
 assert.ok(Number(draws[0].cdfErrorBound)<1e-20);
});
test('explicit sampling agrees with theory at several L/D, including long needles',()=>{
 for(const ratio of [.1,.25,.5,.75,1,2]){
  const n=150000,rng=new RNG(`ratio:${ratio}`),c={...DEFAULTS,lengthMm:90*ratio,spacingMm:90};let hits=0;
  for(let i=0;i<n;i++)hits+=trial(rng,c,i).cross;
  const p=probability(c.lengthMm,c.spacingMm).toNumber();close(hits/n,p,6*Math.sqrt(p*(1-p)/n));
 }
});
test('chunk size, render count, camera and quality do not change explicit outcomes',()=>{
 const c={quantity:'15000',seed:'invariants',backend:'explicit'};
 const a=runToCompletion({...c,renderLimit:2,batchSize:100,camera:'top'});
 const b=runToCompletion({...c,renderLimit:900,batchSize:10000,quality:'performance'});
 assert.equal(a.n,b.n);assert.equal(a.crossings,b.crossings);
 assert.notEqual(a.samples.length,b.samples.length);
});
test('uniform geometric outcomes invariant to a common length/spacing scale',()=>{
 const a=runToCompletion({quantity:'10000',lengthMm:45,spacingMm:90});
 const b=runToCompletion({quantity:'10000',lengthMm:90,spacingMm:180});
 assert.equal(a.crossings,b.crossings);
});
test('finite edges are counted; discard, failed and retry denominators differ',()=>{
 const c={...DEFAULTS,quantity:'1000',boardWidthMm:100,boardDepthMm:100,boundary:'finite',backend:'explicit',seed:'edges'};
 const d=runToCompletion({...c,edgePolicy:'discard'}),f=runToCompletion({...c,edgePolicy:'failed'}),r=runToCompletion({...c,edgePolicy:'retry'});
 assert.ok(BigInt(d.outOfBounds)>0n);assert.equal(BigInt(d.n)+BigInt(d.rejected),1000n);
 assert.equal(f.n,'1000');assert.equal(r.n,'1000');assert.ok(BigInt(r.attempted)>1000n);
});
test('aggregate checkpoints are nested, reproducible and bounded-memory',()=>{
 const a=runToCompletion({quantity:'1e24',renderLimit:2}),b=runToCompletion({quantity:'1e24',renderLimit:500});
 assert.equal(a.crossings,b.crossings);assert.equal(a.n,'1000000000000000000000000');
 assert.ok(a.draws.length<=49);assert.equal(a.samples.length,2);
 assert.equal(a.draws.reduce((n,d)=>n+BigInt(d.crossings),0n).toString(),a.crossings);
 assert.ok(a.warnings.some(x=>x.includes('reference π')));
});
test('run manifests are hashed, verifiable and detect mutation',async()=>{
 const r=runToCompletion({quantity:'163'}),m=await manifest(r,{test:true});assert.equal(await verifyManifest(m),true);
 m.crossings='1';assert.equal(await verifyManifest(m),false);
 assert.equal(canonicalJSON({z:1,a:2}),canonicalJSON({a:2,z:1}));
});

test('portable SHA-256 fallback matches native digest for standard vectors, Unicode and multi-block payloads',async()=>{
 const {sha256Bytes}=await import('../src/core/portable-crypto.js');const {createHash}=await import('node:crypto');
 for(const text of ['', 'abc', 'π 🍀', 'a'.repeat(10000)])assert.equal(sha256Bytes(new TextEncoder().encode(text)),createHash('sha256').update(text).digest('hex'));
});
test('open uniform construction excludes both endpoints even at all-zero/all-one generator words',()=>{
 const r=new RNG('endpoints');r.uint32=()=>0;assert.ok(r.uniform()>0);r.uint32=()=>0xffffffff;assert.ok(r.uniform()<1);
});

test('finite physical shape bounds include head thickness and all three rotated axes',async()=>{
 const {physicalBounds}=await import('../src/core/geometry.js');const center={x:0,y:0,z:0};
 const straight=physicalBounds(center,{x:0,y:0,z:0,w:1},DEFAULTS);close(straight.min.x,-.0225);close(straight.max.x,.0225);close(straight.max.z,.00165);
 const q={x:0,y:Math.SQRT1_2,z:0,w:Math.SQRT1_2};const sideways=physicalBounds(center,q,DEFAULTS);close(sideways.max.x,.00165);close(sideways.min.z,-.0225);close(sideways.max.z,.0225);
});
