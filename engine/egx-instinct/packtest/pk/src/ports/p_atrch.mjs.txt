// #53 ATR Trend Channel Signals [BigBeluga] - faithful port of `trend`.
// atr(100)*2.5 channel around hl2, reseeded each flip: close > upper -> up, close < lower -> down.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), L = Q.len ?? 100, M = Q.mult ?? 2.5;
  const h = b.map(x => x[2]), l = b.map(x => x[3]), c = b.map(x => x[4]);
  const atr = new Array(n).fill(NaN);
  { let sum = 0, prev = NaN;
    for (let i = 1; i < n; i++) {
      const tr = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
      if (i <= L) { sum += tr; if (i === L) { prev = sum / L; atr[i] = prev; } }
      else { prev = (prev * (L - 1) + tr) / L; atr[i] = prev; }
    } }
  let upper = NaN, lower = NaN, trend = 0;
  for (let i = 0; i < n; i++) {
    const hl2 = (h[i] + l[i]) / 2;
    if (i === L && !isNaN(atr[i])) { upper = hl2 + atr[i] * M; lower = hl2 - atr[i] * M; }
    if (!isNaN(upper) && !isNaN(atr[i])) {
      if (c[i] > upper) { trend = 1; upper = hl2 + atr[i] * M; lower = hl2 - atr[i] * M; }
      else if (c[i] < lower) { trend = 0; upper = hl2 + atr[i] * M; lower = hl2 - atr[i] * M; }
    }
    o[i] = trend;
  }
  return o;
}
