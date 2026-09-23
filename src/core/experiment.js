import {uuid} from './portable-crypto.js';
import {validateConfig,chooseBackend,VERSION} from './config.js';
import {RNG} from './rng.js';
import {trial} from './geometry.js';
import {aggregateDraw} from './sampling.js';
import {summary,challengeSatisfied,histogramDiagnostics} from './statistics.js';
export class Experiment {
 constructor(input={}) {
  this.config=validateConfig(input);this.backend=chooseBackend(this.config);
  if(this.backend==='physics')throw new Error('Use the PhysicsExperiment adapter for rigid bodies.');
  if(this.config.challenge&&this.backend!=='explicit')throw new RangeError('Anytime confidence challenge requires explicit independent geometric trials.');
  this.rng=new RNG(this.config.seed,`experiment:${this.backend}`);
  this.visualRng=new RNG(this.config.seed,'aggregate-illustration');
  this.n=0n;this.crossings=0n;this.attempts=0n;this.outOfBounds=0n;this.rejected=0n;this.goal=BigInt(this.config.quantity);
  this.samples=[];this.history=[];this.done=false;this.started=performance.now();this.workMs=0;
  this.angles=new Array(18).fill(0);this.positions=new Array(18).fill(0);
  this.draws=[];this.drawIndex=0;this.failure=null;
  this.startedUTC=new Date().toISOString();this.id=uuid();
 }
 step(requested=this.config.batchSize) {
  if(this.done)return this.snapshot();
  const start=performance.now(),c=this.config;
  if(this.backend==='aggregate'){
   // Fixed, configuration-independent aggregate checkpoints; pause/refresh cannot change RNG consumption.
   const targets=[1n,10n,100n,1000n,10000n,100000n,1000000n,10000000n,100000000n,1000000000n,10000000000n,100000000000n,1000000000000n];
   for(let e=13n;e<=48n;e++)targets.push(10n**e);
   const target=targets.find(t=>t>this.n&&t<this.goal)||this.goal;
   const batch=target-this.n,draw=aggregateDraw(batch,c,this.rng);
   this.crossings+=draw.crossings;this.n=target;this.attempts=this.n;
   this.draws.push({n:batch.toString(),crossings:draw.crossings.toString(),method:draw.method,approximation:draw.approximation,cdfErrorBound:draw.cdfErrorBound});
   // Independent ideal illustrative geometry; it is NOT a subset of the aggregate realization.
   const desired=Math.min(c.renderLimit,Number(this.n<50000n?this.n:50000n));
   while(this.samples.length<desired)this.samples.push(trial(this.visualRng,{...c,boundary:'infinite',crossing:'centerline'},this.samples.length));
  }else{
   const chunk=Math.min(requested,this.goal<=1000n?Math.max(1,Math.ceil(Number(this.goal)/50)):requested,Number(this.goal-this.n));let accepted=0,tries=0;
   while(accepted<chunk && this.n<this.goal){
    const t=trial(this.rng,c,this.attempts.toString());this.attempts++;tries++;
    if(t.out){this.outOfBounds++;if(c.edgePolicy==='retry'){this.rejected++;if(tries>chunk*100+10000)throw new Error('Edge retries exhausted; enlarge the board.');continue;}}
    const included=!t.out||c.edgePolicy==='keep'||c.edgePolicy==='failed';
    // quantity denotes attempts except with explicit retry policy, where it denotes included trials.
    this.n++;accepted++;
    if(!included){this.rejected++;}else if(t.cross&&!(t.out&&c.edgePolicy==='failed'))this.crossings++;
    if(this.samples.length<c.renderLimit)this.samples.push({...t,included});
    if(included){this.angles[Math.min(17,Math.floor(t.theta/Math.PI*18))]++;this.positions[Math.min(17,Math.floor(t.u*18))]++;}
   }
  }
  this.workMs+=performance.now()-start;
  const effective=this.effectiveN();const s=summary(effective,this.crossings,c,{anytime:c.challenge});
  this.history.push({n:effective.toString(),attempted:this.attempts.toString(),crossings:this.crossings.toString(),pi:s.pi,low:s.ciLow,high:s.ciHigh,error:s.absoluteError});
  if(this.history.length>600)this.history=this.history.filter((_,i)=>i%2===0||i===this.history.length-1);
  this.done=this.n>=this.goal||(c.challenge&&challengeSatisfied(s,c.targetError));
  return this.snapshot(s);
 }
 effectiveN(){return this.config.edgePolicy==='discard'&&this.config.boundary==='finite'?this.n-this.rejected:this.n;}
 snapshot(s=null){
  const c=this.config;s??=summary(this.effectiveN(),this.crossings,c,{anytime:c.challenge});
  const elapsedMs=performance.now()-this.started;
  const warnings=[];
  if(this.backend==='aggregate')warnings.push('MODEL-BASED AGGREGATE: the input probability uses reference π. This is a simulated count distribution, not an independent measurement of π.');
  if(this.draws.some(d=>d.approximation))warnings.push('Some aggregate increments use a rounded normal approximation. Per-increment CDF bounds are exported.');
  if(c.crossing!=='centerline')warnings.push('Non-centerline rule: the classical π transform is descriptive only; its confidence interval is not valid for this geometry.');
  if(c.boundary==='finite')warnings.push('Finite-board edge selection may bias the estimator. The classical model interval is descriptive, not a physical coverage guarantee.');
  if(!c.challenge)warnings.push('95% intervals are fixed-sample intervals. Watching them repeatedly does not provide simultaneous 95% coverage.');
  if(this.n<30n)warnings.push('Very small experiment: a close estimate can be luck. Zero crossings give no finite estimate.');
  return {id:this.id,version:VERSION,config:c,backend:this.backend,rng:RNG.id,seed:c.seed,startedUTC:this.startedUTC,done:this.done,completedUTC:this.done?new Date().toISOString():null,...s,progressN:this.n.toString(),goal:this.goal.toString(),attempted:this.attempts.toString(),outOfBounds:this.outOfBounds.toString(),rejected:this.rejected.toString(),elapsedMs,workMs:this.workMs,rate:this.workMs>0?Number(this.n)/(this.workMs/1000):0,rateMeaning:this.backend==='aggregate'?'represented trials / computation second (not explicit throughput)':'explicit trials / computation second',workers:1,samples:this.samples,rendered:this.samples.length,representation:this.backend==='aggregate'?'Independent illustrative ideal sample — NOT sampled from the aggregate count':'First recorded actual trials (IID prefix for the ideal experiment)',history:this.history,orientationHistogram:this.angles,positionHistogram:this.positions,diagnostics:histogramDiagnostics(this.angles,this.positions),draws:this.draws,warnings,statisticallyValidClassical:c.boundary==='infinite'&&c.crossing==='centerline'};
 }
}
export function runToCompletion(c){const e=new Experiment(c);while(!e.done)e.step();return e.snapshot();}
