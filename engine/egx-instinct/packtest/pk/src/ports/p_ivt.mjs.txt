// #36 Institutional Volume Trend [Structure Filter] - faithful port of `trend` (supertrend-style structure).
// atr(14); trend_up = close[1]>trend_up[1] ? max(hl2-2atr, prev) : hl2-2atr ; trend_dn mirrored.
// trend := close > trend_dn[1] ? 1 : close < trend_up[1] ? -1 : hold. state = trend==1 (volume filter is label-only).
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), AL = Q.len ?? 14, M = Q.mult ?? 2;
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const atr = new Array(n).fill(NaN);
  { let sum = 0, prev = NaN;
    for (let i = 1; i < n; i++) {
      const tr = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
      if (i <= AL) { sum += tr; if (i === AL) { prev = sum / AL; atr[i] = prev; } }
      else { prev = (prev * (AL - 1) + tr) / AL; atr[i] = prev; }
    } }
  let tu = NaN, td = NaN, trend = 1;
  for (let i = 0; i < n; i++) {
    if (isNaN(atr[i])) { o[i] = 0; continue; }
    const hl2 = (h[i] + l[i]) / 2, up = hl2 - M * atr[i], dn = hl2 + M * atr[i];
    const tuP = tu, tdP = td;
    tu = (!isNaN(tuP) && c[i - 1] > tuP) ? Math.max(up, tuP) : up;
    td = (!isNaN(tdP) && c[i - 1] < tdP) ? Math.min(dn, tdP) : dn;
    trend = (!isNaN(tdP) && c[i] > tdP) ? 1 : ((!isNaN(tuP) && c[i] < tuP) ? -1 : trend);
    o[i] = trend === 1 ? 1 : 0;
  }
  return o;
}
