export const VERSION = '1.0.0';
export const DEFAULTS = Object.freeze({
  quantity: '163', preset: 'video', mode: 'ideal', backend: 'auto', seed: 'match-lab-163',
  lengthMm: 45, spacingMm: 90, shaftWidthMm: 2, headRadiusMm: 1.65,
  boardWidthMm: 900, boardDepthMm: 620, lineWidthMm: 0.7,
  crossing: 'centerline', boundary: 'infinite', edgePolicy: 'discard',
  matchesPerBox: '40', boxesPerCase: '100', casesPerPallet: '100', palletsPerTruck: '20',
  explicitLimit: '10000000', renderLimit: 1800, batchSize: 50000,
  interval: 'wilson', quality: 'high', surface: 'paper', camera: 'tabletop',
  dropHeightMm: 160, gravity: 9.80665, friction: 0.55, restitution: 0.22,
  density: 550, headDensity: 1500, angularSpeed: 8, lateralSpeed: 0.12, verticalSpeed: 0,
  windX: 0, windZ: 0, drag: 0.08, angularDamping: 0.08,
  tiltDeg: 0, throwPattern: 'scatter', independent: false,
  settleSpeed: 0.005, settleAngular: 0.1, settleSeconds: 0.5, maxPhysicalSeconds: 30,
  timeStep: 1/240, speed: 1, targetError: 0.01, challenge: false,
  reducedMotion: false, overlay: 'none'
});
export function parseCount(value) {
  const s = String(value).trim().replace(/[,_\s]/g, '');
  const m = /^(\d+)(?:\.(\d+))?(?:e\+?(\d+))?$/i.exec(s);
  if (!m) throw new RangeError('Enter a positive integer, such as 1000 or 1e24.');
  const frac = m[2] || '', exp = Number(m[3] || 0) - frac.length;
  if (Math.abs(exp) > 60 || (m[1] + frac).length > 100) throw new RangeError('Supported range: 1 through 1e48 matches.');
  let n = BigInt(m[1] + frac);
  if (exp < 0) { const d = 10n ** BigInt(-exp); if (n % d !== 0n) throw new RangeError('Trial count must be an integer.'); n /= d; }
  else n *= 10n ** BigInt(exp);
  if (n < 1n || n > 10n ** 48n) throw new RangeError('Supported range: 1 through 1e48 matches.');
  return n;
}
export function packaging(c) {
  const box = parseCount(c.matchesPerBox), caseCount = box * parseCount(c.boxesPerCase);
  const pallet = caseCount * parseCount(c.casesPerPallet), truck = pallet * parseCount(c.palletsPerTruck);
  return {box, case: caseCount, pallet, truck};
}
export const PRESETS = [
 ['one','One match','1'], ['pocket','A pocketful','10'], ['box','One box',null], ['boxes','Ten boxes',null],
 ['video','163-match demonstration','163'], ['classroom','A classroom','500'], ['thousand','One thousand','1000'],
 ['case','One case',null], ['cases','100 cases',null], ['pallet','A pallet',null], ['pallets','Ten pallets',null],
 ['truck','A truckload',null], ['fleet','Ten truckloads',null], ['warehouse','100 truckloads',null],
 ['million','One million','1e6'], ['tenmillion','Ten million','1e7'], ['hundredmillion','100 million','1e8'],
 ['billion','One billion','1e9'], ['tenbillion','Ten billion','1e10'], ['hundredbillion','100 billion','1e11'],
 ['trillion','One trillion','1e12'], ['quadrillion','One quadrillion','1e15'], ['quintillion','One quintillion','1e18'],
 ['sextillion','One sextillion','1e21'], ['septillion','One septillion','1e24'],
 ['all','All matches ever created*','1e24'], ['custom','Custom quantity',null]
];
export function presetCount(key, c) {
 const p = packaging(c), item = PRESETS.find(x=>x[0]===key);
 const multipliers = {box:p.box, boxes:10n*p.box, case:p.case, cases:100n*p.case, pallet:p.pallet, pallets:10n*p.pallet, truck:p.truck, fleet:10n*p.truck, warehouse:100n*p.truck};
 return (multipliers[key] || (item?.[2] ? parseCount(item[2]) : parseCount(c.quantity))).toString();
}
export function validateConfig(input = {}) {
 const c = {...DEFAULTS};
 for (const k of Object.keys(DEFAULTS)) if (Object.hasOwn(input,k)) c[k]=input[k];
 c.quantity = parseCount(c.quantity).toString(); c.seed=String(c.seed).slice(0,256);
 for(const k of ['matchesPerBox','boxesPerCase','casesPerPallet','palletsPerTruck','explicitLimit']) c[k]=parseCount(c[k]).toString();
 const ranges = {lengthMm:[1,500],spacingMm:[0.1,5000],shaftWidthMm:[0.1,10],headRadiusMm:[0.1,15],boardWidthMm:[100,10000],boardDepthMm:[100,10000],lineWidthMm:[0,20],renderLimit:[1,50000],batchSize:[100,1000000],dropHeightMm:[10,2000],gravity:[0.1,30],friction:[0,2],restitution:[0,1],density:[50,3000],headDensity:[50,10000],angularSpeed:[0,100],lateralSpeed:[0,5],verticalSpeed:[-5,5],windX:[-10,10],windZ:[-10,10],drag:[0,5],angularDamping:[0,5],tiltDeg:[-25,25],settleSpeed:[0.0001,0.05],settleAngular:[0.001,1],settleSeconds:[0.1,3],maxPhysicalSeconds:[1,120],timeStep:[1/1000,1/60],speed:[0.1,20],targetError:[1e-6,1]};
 for(const [k,[lo,hi]] of Object.entries(ranges)) { const v=Number(c[k]); if(!Number.isFinite(v)||v<lo||v>hi) throw new RangeError(`${k} must be ${lo}–${hi}.`); c[k]=v; }
 for(const k of ['renderLimit','batchSize']) if(!Number.isInteger(c[k])) throw new RangeError(`${k} must be an integer.`);
 const enums = {mode:['ideal','physics','hybrid'],backend:['auto','explicit','aggregate'],interval:['wilson','normal','clopper-pearson'],boundary:['infinite','finite'],edgePolicy:['discard','failed','keep','retry'],crossing:['centerline','physical','visual'],camera:['tabletop','top','macro','free'],surface:['paper','cardboard','wood','lab'],quality:['performance','balanced','high','ultra','cinematic'],throwPattern:['scatter','gentle','handful','pour','rain'],overlay:['none','crossings','centers','parameter','orientation']};
 for(const [k,allowed] of Object.entries(enums)) if(!allowed.includes(c[k])) throw new RangeError(`Invalid ${k}.`);
 for(const k of ['independent','challenge','reducedMotion']) c[k]=Boolean(c[k]);
 if(c.headRadiusMm*2>=c.lengthMm || c.shaftWidthMm>=c.lengthMm) throw new RangeError('The head/shaft must be smaller than total match length.');
 if(c.mode==='physics' && !Number.isSafeInteger(Number(c.quantity))) throw new RangeError('Physical body counts must be exactly representable as JavaScript integers (at most 9,007,199,254,740,991).');
 if(c.mode==='physics' && c.boundary==='infinite') c.boundary='finite';
 if(c.boundary==='finite' && c.edgePolicy==='retry' && (c.lengthMm>Math.min(c.boardWidthMm,c.boardDepthMm)*0.9)) throw new RangeError('Retry requires a board appreciably larger than a match.');
 if(c.challenge && (c.mode==='physics'||c.crossing!=='centerline'||c.boundary!=='infinite')) throw new RangeError('The confidence challenge requires ideal, infinite-plane, centerline trials.');
 if(c.preset!=='all'&&c.preset!=='custom'&&presetCount(c.preset,c)!==c.quantity)c.preset='custom';
 return c;
}
export function chooseBackend(c) {
 const n = BigInt(c.quantity);
 if(c.mode==='physics') return 'physics';
 if(c.backend==='aggregate' || (c.backend==='auto' && n>BigInt(c.explicitLimit))) {
  if(c.boundary!=='infinite' || c.crossing!=='centerline') throw new RangeError('Aggregate sampling supports only ideal infinite-plane centerline geometry.');
  if(c.lengthMm>c.spacingMm && n>1000000000n) throw new RangeError('Long-needle aggregate is limited to 1e9 trials because its coefficient uses floating-point trigonometry. Use L ≤ D at astronomical scales.');
  return 'aggregate';
 }
 if(n>1000000000n) throw new RangeError('Explicit sampling is capped at 1e9 trials; use aggregate for larger counts.');
 return 'explicit';
}
