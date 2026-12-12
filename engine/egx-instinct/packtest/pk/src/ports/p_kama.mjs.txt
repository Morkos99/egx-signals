// #26 Q KAMA Clarity Trend (Quantora) - faithful port: Gaussian(4,2) -> KAMA(45) -> ATR(14)*1.5 channel.
// trend := 1 when close > kama+1.5*atr, -1 when close < kama-1.5*atr, else holds. state = trend==1.
// (useSimpleTrend=false, the file's default.)
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const GL = Q.gLen ?? 4, SG = Q.sigma ?? 2, KL = Q.kamaLen ?? 45, AL = Q.atrLen ?? 14, M = Q.mult ?? 1.5;
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const w = []; let tw = 0;
  for (let i = 0; i < GL; i++) { const x = (i - (GL - 1) / 2) / SG; const v = Math.exp(-0.5 * x * x); w.push(v); tw += v; }
  const f = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) { if (i < GL - 1) continue; let s = 0; for (let k = 0; k < GL; k++) s += c[i - k] * w[k]; f[i] = s / tw; }
  const atr = new Array(n).fill(NaN);
  { let sum = 0, prev = NaN;
    for (let i = 1; i < n; i++) {
      const tr = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
      if (i <= AL) { sum += tr; if (i === AL) { prev = sum / AL; atr[i] = prev; } }
      else { prev = (prev * (AL - 1) + tr) / AL; atr[i] = prev; }
    } }
  const fastSC = 2 / 3, slowSC = 2 / 31;
  const chg = new Array(n).fill(0), cum = new Array(n).fill(0);
  for (let i = 1; i < n; i++) { if (!isNaN(f[i]) && !isNaN(f[i - 1])) chg[i] = Math.abs(f[i] - f[i - 1]); cum[i] = cum[i - 1] + chg[i]; }
  let kama = NaN, trend = 0;
  for (let i = 0; i < n; i++) {
    if (isNaN(f[i])) { o[i] = 0; continue; }
    if (isNaN(kama)) kama = f[i];
    const vol = cum[i] - (i >= KL ? cum[i - KL] : 0);
    if (i >= KL) {
      const dir = Math.abs(f[i] - f[i - KL]);
      const er = vol === 0 ? 0 : dir / vol;
      const sc = Math.pow(er * (fastSC - slowSC) + slowSC, 2);
      kama = kama + sc * (f[i] - kama);
    }
    if (!isNaN(atr[i]) && i >= KL) {
      const up = kama + atr[i] * M, dn = kama - atr[i] * M;
      if (c[i] > up) trend = 1; else if (c[i] < dn) trend = -1;
    }
    o[i] = trend === 1 ? 1 : 0;
  }
  return o;
}
