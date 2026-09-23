import {F, PI} from './fixed.js';
export function coefficient(length, spacing) {
 const r=F.of(length).div(spacing);
 if(r.raw<=F.of(1).raw) return r.mul(2);
 const x=r.toNumber(), root=Math.sqrt((x-1)*(x+1));
 return F.of(2*(1/(x+root)+Math.acos(1/x)));
}
export function probability(length, spacing) {return coefficient(length,spacing).div(PI);}
export function modulo(x,d) {return ((x%d)+d)%d;}
export function nearestDistance(x,d) {const u=modulo(x,d);return Math.min(u,d-u);}
export function segmentCrosses(x1,x2,d,lineWidth=0) {
 const lo=Math.min(x1,x2)-lineWidth/2, hi=Math.max(x1,x2)+lineWidth/2;
 // Endpoint touching counts. A tolerance much smaller than the physical solver tolerance.
 const eps=1e-12*Math.max(1,d,Math.abs(lo),Math.abs(hi));
 return Math.ceil((lo-eps)/d)<=Math.floor((hi+eps)/d);
}
export function quaternionAxis(q) { // local +X expressed in world coordinates
 return {x:1-2*(q.y*q.y+q.z*q.z),y:2*(q.x*q.y+q.w*q.z),z:2*(q.x*q.z-q.w*q.y)};
}
export function rotateVector(v,q) {
 const tx=2*(q.y*v.z-q.z*v.y),ty=2*(q.z*v.x-q.x*v.z),tz=2*(q.x*v.y-q.y*v.x);
 return {x:v.x+q.w*tx+q.y*tz-q.z*ty,y:v.y+q.w*ty+q.z*tx-q.x*tz,z:v.z+q.w*tz+q.x*ty-q.y*tx};
}
export function measuredCrossing(center, q, c) {
 const axis=quaternionAxis(q), L=c.lengthMm/1000, D=c.spacingMm/1000;
 if(c.crossing==='centerline') return segmentCrosses(center.x-axis.x*L/2,center.x+axis.x*L/2,D);
 // Geometry matches the adapter: square-section shaft plus spherical head, not a thickened centerline approximation.
 const w=c.shaftWidthMm/1000, r=c.headRadiusMm/1000, shaftLen=L-2*r;
 const shaftCenter=center.x-axis.x*r;
 const ay=rotateVector({x:0,y:1,z:0},q), az=rotateVector({x:0,y:0,z:1},q);
 const shaftExtent=Math.abs(axis.x)*shaftLen/2+(Math.abs(ay.x)+Math.abs(az.x))*w/2;
 const headCenter=center.x+axis.x*(L/2-r), stripe=c.crossing==='visual'?c.lineWidthMm/1000:0;
 return segmentCrosses(shaftCenter-shaftExtent,shaftCenter+shaftExtent,D,stripe)||segmentCrosses(headCenter-r,headCenter+r,D,stripe);
}
/** World-axis bounds of the actual compound shaft + spherical head, in meters. */
export function physicalBounds(center,q,c){
 const a=quaternionAxis(q),b=rotateVector({x:0,y:1,z:0},q),d=rotateVector({x:0,y:0,z:1},q),r=c.headRadiusMm/1000,L=c.lengthMm/1000,w=c.shaftWidthMm/1000;
 const bounds={min:{},max:{}};
 for(const k of ['x','y','z']){const shaftCenter=center[k]-a[k]*r,headCenter=center[k]+a[k]*(L/2-r),extent=Math.abs(a[k])*(L-2*r)/2+(Math.abs(b[k])+Math.abs(d[k]))*w/2;bounds.min[k]=Math.min(shaftCenter-extent,headCenter-r);bounds.max[k]=Math.max(shaftCenter+extent,headCenter+r);}
 return bounds;
}
export function trial(rng,c,id) {
 const D=c.spacingMm/1000,L=c.lengthMm/1000;
 // theta measured from board lines (the +Z axis), with x the perpendicular direction.
 const u=rng.uniform(), theta=Math.PI*rng.uniform();
 const x=c.boundary==='infinite'?u*D:(u-0.5)*c.boardWidthMm/1000;
 const z=c.boundary==='infinite'?0:(rng.uniform()-0.5)*c.boardDepthMm/1000;
 const ax=Math.sin(theta),az=Math.cos(theta), q={x:0,y:Math.sin((theta-Math.PI/2)/2),z:0,w:Math.cos((theta-Math.PI/2)/2)};
 const cross=c.crossing==='centerline'?nearestDistance(x,D)<=L/2*Math.abs(ax):measuredCrossing({x,y:0,z},q,c);
 let out=c.boundary==='finite'&&(Math.abs(x)+Math.abs(ax)*L/2>c.boardWidthMm/2000||Math.abs(z)+Math.abs(az)*L/2>c.boardDepthMm/2000);
 if(c.boundary==='finite'&&c.crossing!=='centerline'){const b=physicalBounds({x,y:0,z},q,c);out=b.min.x<-c.boardWidthMm/2000||b.max.x>c.boardWidthMm/2000||b.min.z<-c.boardDepthMm/2000||b.max.z>c.boardDepthMm/2000;}
 return {id,x,z,theta,u:modulo(x,D)/D,distance:nearestDistance(x,D),threshold:L/2*Math.abs(ax),cross,out};
}
