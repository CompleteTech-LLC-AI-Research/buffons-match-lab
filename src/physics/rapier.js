/** Mature-engine physical drop implementation. No custom rigid-body solver.
 * Install pinned dependencies with npm install. This adapter deliberately fails
 * closed when Rapier is unavailable; it never substitutes animated ideal trials.
 */
import {validateConfig,VERSION} from '../core/config.js';
import {RNG} from '../core/rng.js';
import {measuredCrossing,quaternionAxis,rotateVector,nearestDistance,modulo,physicalBounds} from '../core/geometry.js';
import {summary,histogramDiagnostics} from '../core/statistics.js';
let enginePromise;
export async function loadRapier(){
 // Use the pinned ESM build in both Node and the local browser server.
 enginePromise??=import('../../node_modules/@dimforge/rapier3d-compat/rapier.es.js').then(async m=>{const R=m.default??m;await R.init();return R;});
 return enginePromise;
}
export class PhysicsExperiment {
 static async create(input){return new PhysicsExperiment(await loadRapier(),input);}
 constructor(R,input){
  this.R=R;this.config=validateConfig({...input,mode:'physics',boundary:'finite'});const c=this.config;
  if(c.edgePolicy==='retry')throw new RangeError('Physical retry is not implemented. Choose discard, failed throw, or keep; ideal mode supports automatic retry.');
  this.backend='physics';this.goal=Number(c.quantity);this.rng=new RNG(c.seed,'physical-initial-conditions');
  this.id=crypto.randomUUID();this.startedUTC=new Date().toISOString();this.started=performance.now();this.workMs=0;
  this.simTime=0;this.spawned=0;this.records=[];this.active=[];this.retired=[];this.timeline=[];this.history=[];this.done=false;this.timedOut=false;
  this.colliderOwners=new Map();this.collisions=0;this.snapshotCount=0;
  const tilt=c.tiltDeg*Math.PI/180;
  this.world=new R.World({x:-c.gravity*Math.sin(tilt),y:-c.gravity*Math.cos(tilt),z:0});
  this.world.timestep=c.timeStep;
  this.world.integrationParameters.lengthUnit=c.lengthMm/1000;
  this.world.integrationParameters.numSolverIterations=8;
  this.world.integrationParameters.maxCcdSubsteps=4;
  this.events=new R.EventQueue(true);
  const boardBody=this.world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0,-.006,0));
  const board=this.world.createCollider(R.ColliderDesc.cuboid(c.boardWidthMm/2000,.006,c.boardDepthMm/2000).setFriction(c.friction).setRestitution(c.restitution),boardBody);
  this.boardHandle=board.handle;
  const floorBody=this.world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0,-.022,0));
  this.world.createCollider(R.ColliderDesc.cuboid(c.boardWidthMm/500,.01,c.boardDepthMm/500).setFriction(c.friction).setRestitution(c.restitution),floorBody);
  this.releasePlan=this.makeReleasePlan();
  if(c.independent)this.spawnNext();
  else if(!['pour','rain'].includes(c.throwPattern))while(this.spawned<this.goal)this.spawnNext();
  this.timeline.push({time:0,event:'Run initialized',bodies:this.spawned});
 }
 makeReleasePlan(){
  const c=this.config,L=c.lengthMm/1000,cell=L*1.15,W=c.boardWidthMm/1000,D=c.boardDepthMm/1000;
  let width=W*.82,depth=D*.82;
  if(c.throwPattern==='handful'){width=Math.min(width,.20);depth=Math.min(depth,.20);}
  const nx=Math.max(1,Math.floor(width/cell)),nz=Math.max(1,Math.floor(depth/cell));
  const cells=[];for(let z=0;z<nz;z++)for(let x=0;x<nx;x++)cells.push([x,z]);
  for(let i=cells.length-1;i>0;i--){const j=Math.floor(this.rng.uniform()*(i+1));[cells[i],cells[j]]=[cells[j],cells[i]];}
  const plan=[];
  for(let i=0;i<this.goal;i++){
   const [ix,iz]=cells[i%cells.length],layer=Math.floor(i/cells.length);
   let x=(ix-(nx-1)/2)*cell,z=(iz-(nz-1)/2)*cell,y=c.dropHeightMm/1000+layer*cell;
   // Non-overlapping enclosing-sphere lattice; orientation remains random. This is
   // an explicit, nonuniform release distribution, not disguised ideal placement.
   if(c.independent||['pour','rain'].includes(c.throwPattern)){
    const spread=c.throwPattern==='pour'?.08:1;
    x=(this.rng.uniform()-.5)*(W-L)*.85*spread;z=(this.rng.uniform()-.5)*(D-L)*.85*spread;y=c.dropHeightMm/1000;
   }
   plan.push({x,y,z});
  }
  return plan;
 }
 spawnNext(){
  if(this.spawned>=this.goal)return;
  const R=this.R,c=this.config,id=this.spawned++,p=this.releasePlan[id],q=this.rng.quaternion();
  const gentle=c.throwPattern==='gentle';
  const vx=(this.rng.uniform()-.5)*2*c.lateralSpeed*(gentle ? .15 : 1),vz=(this.rng.uniform()-.5)*2*c.lateralSpeed*(gentle ? .15 : 1);
  const omega={x:this.rng.normal()*c.angularSpeed,y:this.rng.normal()*c.angularSpeed,z:this.rng.normal()*c.angularSpeed};
  const body=this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z).setRotation(q).setLinvel(vx,c.verticalSpeed,vz).setAngvel(omega).setLinearDamping(c.drag).setAngularDamping(c.angularDamping).setCcdEnabled(true).setCanSleep(true));
  const L=c.lengthMm/1000,r=c.headRadiusMm/1000,w=c.shaftWidthMm/1000;
  const shaftDesc=R.ColliderDesc.cuboid((L-2*r)/2,w/2,w/2).setTranslation(-r,0,0).setDensity(c.density).setFriction(c.friction).setRestitution(c.restitution).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS);
  const headDesc=R.ColliderDesc.ball(r).setTranslation(L/2-r,0,0).setDensity(c.headDensity).setFriction(c.friction).setRestitution(c.restitution).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS);
  const shaft=this.world.createCollider(shaftDesc,body),head=this.world.createCollider(headDesc,body);
  const record={id,body,initialPosition:{...p},initialQuaternion:{...q},initialVelocity:{x:vx,y:c.verticalSpeed,z:vz},initialAngularVelocity:{...omega},releasedAt:this.simTime,restTime:0,collisions:0,settled:false,firstImpact:null,shaftCollider:shaft.handle,headCollider:head.handle};
  this.colliderOwners.set(shaft.handle,record);this.colliderOwners.set(head.handle,record);this.active.push(record);this.records.push(record);
  this.timeline.push({time:this.simTime,event:'Match released',id});
 }
 advance(steps=1){
  if(this.done)return;const start=performance.now(),c=this.config;
  for(let step=0;step<steps&&!this.done;step++){
   if(!c.independent&&['pour','rain'].includes(c.throwPattern)&&this.spawned<this.goal){
    const interval=c.throwPattern==='pour'?.12:.04;
    if(this.simTime>=this.spawned*interval)this.spawnNext();
   }
   for(const r of this.active){
    // Linear air-relative relaxation is a phenomenological drag model, not CFD.
    r.body.resetForces(false);
    if((c.windX||c.windZ)&&c.drag){const mass=r.body.mass();r.body.addForce({x:mass*c.drag*c.windX,y:0,z:mass*c.drag*c.windZ},false);}
   }
   this.world.step(this.events);this.simTime+=c.timeStep;
   this.events.drainCollisionEvents((a,b,started)=>{
    if(!started)return;this.collisions++;
    for(const h of [a,b]){const r=this.colliderOwners.get(h);if(r){r.collisions++;r.firstImpact??=this.simTime;}}
    if(this.collisions===1)this.timeline.push({time:this.simTime,event:'First contact'});
   });
   let allRest=this.spawned===this.goal;
   for(const r of [...this.active]){
    const v=r.body.linvel(),w=r.body.angvel(),p=r.body.translation();
    const quiet=Math.hypot(v.x,v.y,v.z)<c.settleSpeed&&Math.hypot(w.x,w.y,w.z)<c.settleAngular;
    r.restTime=quiet?r.restTime+c.timeStep:0;r.settled=r.restTime>=c.settleSeconds;if(r.settled)r.settledAt??=this.simTime;else r.settledAt=null;
    const escaped=p.y<-.5||Math.abs(p.x)>c.boardWidthMm/250||Math.abs(p.z)>c.boardDepthMm/250;
    if(escaped){r.escaped=true;r.settled=false;r.settledAt=null;}
    if(!r.settled&&!r.escaped)allRest=false;
    if(c.independent&&(r.settled||r.escaped)){
     r.final=this.measure(r);this.retired.push(r.final);
     this.colliderOwners.delete(r.shaftCollider);this.colliderOwners.delete(r.headCollider);
     this.world.removeRigidBody(r.body);this.active=this.active.filter(a=>a!==r);
     this.spawnNext();allRest=this.spawned===this.goal&&this.active.length===0;
    }
   }
   if(allRest){this.done=true;this.timeline.push({time:this.simTime,event:'All attempts resolved: quiet bodies measured; escaped bodies handled by the edge policy'});}
   if(this.simTime>=c.maxPhysicalSeconds){this.done=true;this.timedOut=!allRest;this.timeline.push({time:this.simTime,event:allRest?'Completed':'Timeout; unsettled bodies are NOT forced to settle or counted'});}
  }
  this.workMs+=performance.now()-start;
 }
 measure(r){
  const c=this.config,p=r.body.translation(),q=r.body.rotation(),axis=quaternionAxis(q),L=c.lengthMm/1000;
  const bounds=physicalBounds(p,q,c),out=r.escaped||bounds.min.x<-c.boardWidthMm/2000||bounds.max.x>c.boardWidthMm/2000||bounds.min.z<-c.boardDepthMm/2000||bounds.max.z>c.boardDepthMm/2000;
  const cross=!r.escaped&&measuredCrossing(p,q,c);
  let theta=Math.atan2(axis.x,axis.z);if(theta<0)theta+=Math.PI;
  const D=c.spacingMm/1000;
  return {id:r.id,x:p.x,y:p.y,z:p.z,q:{...q},theta,u:modulo(p.x,D)/D,cross,out,included:r.escaped?c.edgePolicy==='failed':(!out||c.edgePolicy!=='discard'),settled:r.settled,escaped:Boolean(r.escaped),distance:nearestDistance(p.x,D),threshold:L/2*Math.abs(axis.x),collisions:r.collisions,settlingTime:r.settledAt==null?null:r.settledAt-r.releasedAt,initialPosition:r.initialPosition,initialQuaternion:r.initialQuaternion,initialVelocity:r.initialVelocity,initialAngularVelocity:r.initialAngularVelocity,massKg:r.body.mass(),centerOfMass:{...r.body.worldCom()},firstImpact:r.firstImpact};
 }
 snapshot(){
  const c=this.config,live=this.active.map(r=>this.measure(r)),records=[...this.retired,...live];
  const settled=records.filter(r=>r.settled),resolved=records.filter(r=>r.settled||r.escaped),included=resolved.filter(r=>r.included);
  const hits=included.filter(r=>r.cross&&!(r.out&&c.edgePolicy==='failed')).length;
  const s=summary(BigInt(included.length),BigInt(hits),c),angles=new Array(18).fill(0),positions=new Array(18).fill(0);
  for(const r of included){angles[Math.min(17,Math.floor(r.theta/Math.PI*18))]++;positions[Math.min(17,Math.floor(r.u*18))]++;}
  const frame={n:String(included.length),attempted:String(this.spawned),crossings:s.crossings,pi:s.pi,low:s.ciLow,high:s.ciHigh,error:s.absoluteError};
  this.history.push(frame);if(this.history.length>500)this.history=this.history.filter((_,i)=>i%2===0||i===this.history.length-1);
  const r={id:this.id,version:VERSION,config:c,backend:'physics',physicsEngine:`Rapier ${this.R.version?.()??'0.17.3'}`,rng:RNG.id,seed:c.seed,startedUTC:this.startedUTC,completedUTC:this.done?new Date().toISOString():null,...s,done:this.done,timedOut:this.timedOut,provisional:!this.done||this.timedOut,goal:String(this.goal),progressN:String(resolved.length),attempted:String(this.spawned),outOfBounds:String(resolved.filter(r=>r.out).length),rejected:String(resolved.filter(r=>!r.included).length),settledCount:settled.length,unreleased:this.goal-this.spawned,unsettled:records.filter(r=>!r.settled&&!r.escaped).length,elapsedMs:performance.now()-this.started,simulatedSeconds:this.simTime,workMs:this.workMs,rate:this.workMs?settled.length/(this.workMs/1000):0,rateMeaning:'settled bodies / computation second',workers:0,computeThread:'main thread; fixed-step Rapier adapter',samples:records,rendered:records.length,representation:c.independent?'Actual independent rigid-body drops; removed bodies remain as labeled visual ghosts':'Actual rigid bodies — one displayed match per simulated body',history:this.history,orientationHistogram:angles,positionHistogram:positions,diagnostics:histogramDiagnostics(angles,positions),collisions:this.collisions,averageSettlingTime:settled.length?settled.reduce((a,r)=>a+r.settlingTime,0)/settled.length:null,pileFraction:included.length?included.filter(r=>r.y>c.headRadiusMm/1000*2.5).length/included.length:0,timeline:this.timeline.slice(-5000),warnings:['PHYSICAL RESULT: finite-board throws, drag, and collisions may violate the ideal model. The classical π transform and interval are descriptive, not a coverage guarantee.','Mass, friction, restitution, and drag are assumed defaults, not experimentally calibrated material constants.','Drag is linear damping plus a wind-relative force, not a fluid-dynamics model.','Escaped bodies are resolved, not called settled: included as failures only under the failed-throw policy; otherwise excluded.','Physical determinism is not guaranteed across hardware or browser/runtime versions.',...(!c.independent?['Batch release uses a non-overlapping lattice; landing positions are not assumed uniform or independent.']:[]),...(this.timedOut?['Timed out: only settled bodies are counted. No instant-settle teleportation was used.']:[])],statisticallyValidClassical:false};
  return r;
 }
 dispose(){this.events.free();this.world.free();}
}
