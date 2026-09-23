import {F} from './fixed.js';
import {probability} from './geometry.js';
/** Marsaglia–Tsang gamma sampler. Shape >= 1 in the beta splitting application. */
function gamma(shape,rng) {
 if(shape<=0)throw new RangeError('Gamma shape must be positive');
 if(shape<1)return gamma(shape+1,rng)*rng.uniform()**(1/shape);
 const d=shape-1/3,c=1/Math.sqrt(9*d);
 for(let attempt=0;attempt<100000;attempt++){
  const x=rng.normal(),v0=1+c*x;if(v0<=0)continue;const v=v0*v0*v0,u=rng.uniform();
  if(u<1-0.0331*x**4||Math.log(u)<0.5*x*x+d*(1-v+Math.log(v)))return d*v;
 }
 throw new Error('Gamma sampler iteration safety limit reached');
}
/** Binomial by order-statistic beta splitting; NOT a normal approximation.
 * If B is the a-th order statistic of n uniforms, B~Beta(a,n+1-a).
 * Condition on B and recurse into the half containing p. Base case: Bernoulli.
 * 'Exact distribution algorithm' means no asymptotic approximation; floating-point
 * gamma/rejection arithmetic and a finite pseudorandom generator are still used.
 */
export function binomial(n,p,rng) {
 if(!Number.isSafeInteger(n)||n<0||n>1e9||p<0||p>1)throw new RangeError('Binomial range: integer N ≤ 1e9, 0 ≤ p ≤ 1');
 if(p===0||n===0)return 0;if(p===1)return n;
 let result=0;
 while(n>64){
  const a=1+Math.floor(n/2),b=n+1-a,g1=gamma(a,rng),g2=gamma(b,rng),beta=g1/(g1+g2);
  if(beta>=p){n=a-1;p=p/beta;}else{result+=a;n=b-1;p=(p-beta)/(1-beta);}
  p=Math.max(0,Math.min(1,p));
 }
 for(let i=0;i<n;i++)if(rng.uniform()<p)result++;
 return result;
}
export function aggregateDraw(n,config,rng) {
 n=BigInt(n);const p=probability(config.lengthMm,config.spacingMm);
 if(n<=1000000000n)return {crossings:BigInt(binomial(Number(n),p.toNumber(),rng)),method:'binomial beta-splitting (floating-point, no asymptotic approximation)',approximation:false,cdfErrorBound:null};
 const q=F.of(1).sub(p),variance=F.of(n).mul(p).mul(q),sd=variance.sqrt();
 if(variance.raw<=F.of(10000).raw)throw new RangeError('The normal approximation requires Np(1−p) > 10000.');
 const z=rng.normal();
 const value=F.of(n).mul(p).add(sd.mul(F.of(z))).roundInt();
 const crossings=value<0n?0n:value>n?n:value;
 // Conservative bound: Berry–Esseen for Bernoulli sum plus one rounding interval.
 const bound=p.mul(p).add(q.mul(q)).mul('0.56').div(sd).add(F.of(1).div(sd.mul('2.5066282746310005')));
 return {crossings,method:'rounded normal approximation to binomial; 90-decimal count arithmetic',approximation:true,cdfErrorBound:bound.toString(55),normalVariate:z};
}
