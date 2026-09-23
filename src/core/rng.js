/** xoshiro128** v1 with a deterministic, domain-separated UTF-16 seed expansion.
 * Not cryptographic. One computational worker; no claim of arbitrary parallel streams.
 * Reference: https://prng.di.unimi.it/xoshiro128starstar.c
 */
function hashSeed(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) { h = Math.imul(h ^ text.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
}
const rotl = (x, k) => (x << k) | (x >>> (32 - k));
export class RNG {
  static id = 'xoshiro128**/1; seed-expansion=xmur3-utf16/1; uniform=open52/1';
  constructor(seed, domain = 'experiment') {
    const h = hashSeed(JSON.stringify([String(seed), domain]));
    this.s = [h(), h(), h(), h()]; if (this.s.every(x => x === 0)) this.s[0] = 1;
  }
  uint32() {
    const s = this.s; const result = Math.imul(rotl(Math.imul(s[1], 5), 7), 9) >>> 0; const t = s[1] << 9;
    s[2] ^= s[0]; s[3] ^= s[1]; s[1] ^= s[2]; s[0] ^= s[3]; s[2] ^= t; s[3] = rotl(s[3], 11);
    return result;
  }
  // Open (0,1) variates with 52 random bits, safe for log() and gamma rejection.
  uniform() { return ((this.uint32() >>> 6) * 67108864 + (this.uint32() >>> 6) + 0.5) / 4503599627370496; }
  normal() { return Math.sqrt(-2 * Math.log(this.uniform())) * Math.cos(2 * Math.PI * this.uniform()); }
  quaternion() {
    // Uniform SO(3), not uniform Euler angles. Shoemake's construction.
    const u = this.uniform(), a = 2 * Math.PI * this.uniform(), b = 2 * Math.PI * this.uniform();
    return {x: Math.sqrt(1-u)*Math.sin(a), y: Math.sqrt(1-u)*Math.cos(a), z: Math.sqrt(u)*Math.sin(b), w: Math.sqrt(u)*Math.cos(b)};
  }
}
export function newSeed() {
  const a = new Uint32Array(2); globalThis.crypto.getRandomValues(a); return [...a].map(x => x.toString(16).padStart(8,'0')).join('');
}
