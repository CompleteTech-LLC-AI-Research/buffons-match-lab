import {F, PI, Z95} from './fixed.js';
import {coefficient, probability} from './geometry.js';
const lnGamma=(z)=>{
 const p=[676.5203681218851,-1259.1392167224028,771.3234287776531,-176.6150291621406,12.507343278686905,-0.13857109526572012,9.984369578019572e-6,1.5056327351493116e-7];
 if(z<0.5) return Math.log(Math.PI)-Math.log(Math.sin(Math.PI*z))-lnGamma(1-z);
 z--;let x=0.9999999999998099;for(let i=0;i<p.length;i++)x+=p[i]/(z+i+1);
 const t=z+p.length-0.5;return 0.5*Math.log(2*Math.PI)+(z+0.5)*Math.log(t)-t+Math.log(x);
};
function betaFraction(a,b,x) {
 const tiny=1e-300;let c=1,d=1-(a+b)*x/(a+1);if(Math.abs(d)<tiny)d=tiny;d=1/d;let h=d;
 for(let m=1;m<=400;m++) {
  let aa=m*(b-m)*x/((a+2*m-1)*(a+2*m));d=1+aa*d;if(Math.abs(d)<tiny)d=tiny;c=1+aa/c;if(Math.abs(c)<tiny)c=tiny;d=1/d;h*=d*c;
  aa=-(a+m)*(a+b+m)*x/((a+2*m)*(a+2*m+1));d=1+aa*d;if(Math.abs(d)<tiny)d=tiny;c=1+aa/c;if(Math.abs(c)<tiny)c=tiny;d=1/d;const delta=d*c;h*=delta;
  if(Math.abs(delta-1)<3e-14)return h;
 }
 throw new Error('Incomplete beta did not converge; choose Wilson.');
}
export function betaCDF(x,a,b) {
 if(x<=0)return 0;if(x>=1)return 1;
 const bt=Math.exp(lnGamma(a+b)-lnGamma(a)-lnGamma(b)+a*Math.log(x)+b*Math.log1p(-x));
 return x<(a+1)/(a+b+2)?bt*betaFraction(a,b,x)/a:1-bt*betaFraction(b,a,1-x)/b;
}
export function betaQuantile(p,a,b) {
 let lo=0,hi=1;for(let i=0;i<90;i++){const m=(lo+hi)/2;if(betaCDF(m,a,b)<p)lo=m;else hi=m;}return (lo+hi)/2;
}
export function probabilityInterval(n,c,method='wilson') {
 n=BigInt(n);c=BigInt(c);if(n===0n)return {low:F.of(0),high:F.of(1),method};
 const N=F.of(n), p=F.of(c).div(N),q=F.of(1).sub(p),z2=Z95.mul(Z95);
 if(method==='clopper-pearson') {
  if(n>1000000n)throw new RangeError('Clopper–Pearson is supported through 1e6 trials; choose Wilson for larger counts.');
  const nn=Number(n),cc=Number(c);
  return {low:F.of(cc===0?0:betaQuantile(.025,cc,nn-cc+1)),high:F.of(cc===nn?1:betaQuantile(.975,cc+1,nn-cc)),method:'clopper-pearson (numeric beta inversion)'};
 }
 if(method==='normal') {const d=Z95.mul(p.mul(q).div(N).sqrt());return {low:p.sub(d).max(0),high:p.add(d).min(1),method:'normal (unreliable at small N / extremes)'};}
 const denom=F.of(1).add(z2.div(N)),center=p.add(z2.div(N.mul(2))).div(denom);
 const half=Z95.mul(p.mul(q).div(N).add(z2.div(N.mul(N).mul(4))).sqrt()).div(denom);
 return {low:c===0n?F.of(0):center.sub(half).max(0),high:c===n?F.of(1):center.add(half).min(1),method:'wilson'};
}
export function anytimeInterval(n,c) {
 // Hoeffding + union bound: alpha_n = .05/(n(n+1)), summing to .05.
 // Valid simultaneously over ALL positive integer trial counts for independent Bernoulli trials.
 n=BigInt(n);c=BigInt(c);if(n===0n)return {low:F.of(0),high:F.of(1),method:'anytime Hoeffding'};
 const p=F.of(c).div(n),logN=Math.log(Number(n));
 const logTerm=Math.log(40)+logN+Math.log(Number(n+1n));
 const radius=F.of(logTerm).div(F.of(n).mul(2)).sqrt();
 return {low:p.sub(radius).max(0),high:p.add(radius).min(1),method:'95% anytime Hoeffding (alpha-spending, conservative)'};
}
export function summary(n,c,config,{anytime=false}={}) {
 n=BigInt(n);c=BigInt(c);if(c<0n||n<0n||c>n)throw new RangeError('Require 0 ≤ crossings ≤ trials.');
 const K=coefficient(config.lengthMm,config.spacingMm),theory=probability(config.lengthMm,config.spacingMm);
 let interval;
 try {interval=anytime?anytimeInterval(n,c):probabilityInterval(n,c,config.interval);} catch(e) {interval=probabilityInterval(n,c,'wilson');interval.method=`Wilson fallback: ${e.message}`;}
 const out={n:n.toString(),crossings:c.toString(),referencePi:PI.toString(60),expectedP:theory.toString(60),observedP:n?F.of(c).div(n).toString(60):null,pi:null,absoluteError:null,relativeError:null,standardError:null,ciLow:null,ciHigh:null,ciUpperUnbounded:true,ciMethod:interval.method,interpretation:'model-valid only for independent uniform centerline trials'};
 if(n===0n)return out;
 out.ciLow=K.div(interval.high).toString(60);
 if(interval.low.raw>0n){out.ciHigh=K.div(interval.low).toString(60);out.ciUpperUnbounded=false;}
 if(c>0n){
  const p=F.of(c).div(n),estimate=K.mul(n).div(c),error=estimate.sub(PI).abs();
  out.pi=estimate.toString(60);out.absoluteError=error.toString(65);out.relativeError=error.div(PI).toString(65);
  out.standardError=K.mul(p.mul(F.of(1).sub(p)).div(n).sqrt()).div(p.mul(p)).toString(60);
 }
 return out;
}
export function targetProjection(config,target) {
 const p=probability(config.lengthMm,config.spacingMm), K=coefficient(config.lengthMm,config.spacingMm);
 return Z95.mul(Z95).mul(K.mul(K)).mul(F.of(1).sub(p)).div(p.mul(p).mul(p)).div(F.of(target).mul(target)).roundInt().toString();
}
export function challengeSatisfied(s,target) {
 if(!s.pi||!s.ciLow||!s.ciHigh)return false;
 const estimate=F.of(s.pi),tol=F.of(target);
 return estimate.sub(s.ciLow).raw<=tol.raw && F.of(s.ciHigh).sub(estimate).raw<=tol.raw;
}
export function histogramDiagnostics(angles,positions) {
 const count=angles.reduce((a,b)=>a+b,0),k=angles.length;
 if(count<5*k)return {count,status:'insufficient data',orientationChi2:null,positionChi2:null};
 const chi=h=>h.reduce((s,x)=>s+(x-count/k)**2/(count/k),0);
 // Wilson–Hilferty 99% chi-square threshold, descriptive diagnostic only.
 const df=k-1,critical=df*(1-2/(9*df)+2.326347874*Math.sqrt(2/(9*df)))**3;
 const a=chi(angles),p=chi(positions);
 return {count,status:(a>critical||p>critical)?'potential nonuniformity — diagnostic, not a calibrated sequential test':'no obvious marginal nonuniformity (does not prove independence)',orientationChi2:a,positionChi2:p,thresholdApprox99:critical};
}
