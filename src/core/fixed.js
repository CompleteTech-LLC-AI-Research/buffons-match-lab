/** 90-decimal fixed-point arithmetic for counts, probabilities, and intervals.
 * No conversion of astronomical integer counts to floating point in arithmetic.
 * Transcendental calculations outside this module are explicitly precision-limited.
 */
export const DIGITS = 90;
export const SCALE = 10n ** BigInt(DIGITS);
export function isqrt(n) {
  if (n < 0n) throw new RangeError('Square root of negative number');
  if (n < 2n) return n;
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2));
  for (;;) { const y = (x + n / x) / 2n; if (y >= x) return x; x = y; }
}
export class F {
  constructor(raw) { this.raw = raw; }
  static of(value) {
    if (value instanceof F) return value;
    if (typeof value === 'bigint') return new F(value * SCALE);
    const s = String(value).trim();
    const m = /^([+-]?)(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(s);
    if (!m) throw new TypeError(`Not a finite decimal: ${s}`);
    const exponent = Number(m[4] || 0);
    if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > 400) throw new RangeError('Decimal exponent out of range');
    const frac = m[3] || ''; const shift = DIGITS + exponent - frac.length;
    const a = BigInt(m[2] + frac); const sign = m[1] === '-' ? -1n : 1n;
    return new F(sign * (shift >= 0 ? a * 10n ** BigInt(shift) : a / 10n ** BigInt(-shift)));
  }
  add(b) { return new F(this.raw + F.of(b).raw); }
  sub(b) { return new F(this.raw - F.of(b).raw); }
  mul(b) { return new F(this.raw * F.of(b).raw / SCALE); }
  div(b) { const d = F.of(b).raw; if (d === 0n) throw new RangeError('Division by zero'); return new F(this.raw * SCALE / d); }
  sqrt() { return new F(isqrt(this.raw * SCALE)); }
  abs() { return new F(this.raw < 0n ? -this.raw : this.raw); }
  min(b) { b = F.of(b); return this.raw < b.raw ? this : b; }
  max(b) { b = F.of(b); return this.raw > b.raw ? this : b; }
  roundInt() { return this.raw < 0n ? -((-this.raw + SCALE / 2n) / SCALE) : (this.raw + SCALE / 2n) / SCALE; }
  toNumber() { return Number(this.raw) / Number(SCALE); }
  toString(places = 40) {
    const neg = this.raw < 0n; const v = neg ? -this.raw : this.raw;
    const frac = (v % SCALE).toString().padStart(DIGITS, '0').slice(0, places).replace(/0+$/, '');
    return `${neg ? '-' : ''}${v / SCALE}${frac ? '.' + frac : ''}`;
  }
}
export const PI = F.of('3.141592653589793238462643383279502884197169399375105820974944592307816406286208998628034825');
export const Z95 = F.of('1.959963984540054235524594430520551528');
