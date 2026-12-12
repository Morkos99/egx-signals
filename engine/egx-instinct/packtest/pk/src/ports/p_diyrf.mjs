// #29 DIY Custom Strategy Builder [ZP] - default config: leading = Range Filter (Default type, per 100,
// mult 3.0), alternate-signal mode. CondIni state: 1 on uprf, -1 on downrf. State = CondIni==1.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const src = b.map(x => x[4]);
  const per = Q.per ?? 100, mult = Q.mult ?? 3.0;
  const ema = (x, t) => { const a = 2 / (t + 1), r = new Float64Array(n); r[0] = x[0]; for (let i = 1; i < n; i++) r[i] = r[i - 1] + a * (x[i] - r[i - 1]); return r; };
  const absd = new Float64Array(n);
  for (let i = 1; i < n; i++) absd[i] = Math.abs(src[i] - src[i - 1]);
  const avrng = ema(absd, per);
  const smrng = ema(avrng, per * 2 - 1).map(x => x * mult);
  const filt = new Float64Array(n); filt[0] = src[0];
  const up = new Float64Array(n), dn = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    const r = smrng[i], p = filt[i - 1], x = src[i];
    filt[i] = x > p ? (x - r < p ? p : x - r) : (x + r > p ? p : x + r);
    up[i] = filt[i] > filt[i - 1] ? up[i - 1] + 1 : filt[i] < filt[i - 1] ? 0 : up[i - 1];
    dn[i] = filt[i] < filt[i - 1] ? dn[i - 1] + 1 : filt[i] > filt[i - 1] ? 0 : dn[i - 1];
  }
  let cond = 0;
  for (let i = 1; i < n; i++) {
    const rfUp = src[i] > filt[i] && up[i] > 0;
    const rfDn = src[i] < filt[i] && dn[i] > 0;
    if (rfUp) cond = 1; else if (rfDn) cond = -1;
    o[i] = cond === 1 ? 1 : 0;
  }
  return o;
}
