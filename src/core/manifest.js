import {sha256Bytes} from './portable-crypto.js';
import {VERSION} from './config.js';
export function canonicalJSON(x) {
 if(x===null||typeof x!=='object')return JSON.stringify(x);
 if(Array.isArray(x))return '['+x.map(canonicalJSON).join(',')+']';
 return '{'+Object.keys(x).sort().filter(k=>x[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonicalJSON(x[k])).join(',')+'}';
}
export async function sha256(value) {
 const bytes=new TextEncoder().encode(typeof value==='string'?value:canonicalJSON(value));
 if(!globalThis.crypto?.subtle)return sha256Bytes(bytes);
 const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
}
export async function manifest(result,environment={}) {
 const content={schema:'buffons-match-lab/run/v1',softwareVersion:VERSION,...result,environment:{platform:globalThis.navigator?.platform??'node',userAgent:globalThis.navigator?.userAgent??`node ${globalThis.process?.version||''}`,logicalCPUs:globalThis.navigator?.hardwareConcurrency??null,...environment},precision:{counts:'decimal integer strings',arithmetic:'90-decimal fixed-point',geometricTrig:'IEEE-754 Math.sin/cos',crossHardware:'Same software/runtime/backend required; cross-engine transcendental and physics determinism not promised'},samples:result.samples};
 return {...content,integrity:{algorithm:'SHA-256',canonicalization:'sorted-object-keys/json/v1; integrity excluded',sha256:await sha256(content)}};
}
export async function verifyManifest(m){const {integrity,...body}=m;return Boolean(integrity?.sha256)&&await sha256(body)===integrity.sha256;}
export function csvRows(result){
 const rows=[['n','attempted','crossings','pi','ci_low','ci_high','absolute_error'],...result.history.map(p=>[p.n,p.attempted,p.crossings,p.pi,p.low,p.high,p.error])];
 return rows.map(row=>row.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(',')).join('\r\n');
}
