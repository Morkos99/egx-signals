// #30 Volume Channel Flow [ChartPrime] - port of the channel `trend` (volume profile is display-only).
// atr(200)*3 channel around hl2 seeded at bar 201, reseeded each flip: close > top -> up, close < bot -> down.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), L = Q.atrLen ?? 200, W = Q.width ?? 3, SEED = Q.seed ?? 201;
  const h = b.map(x => x[2]), l = b.map(x => x[3]), c = b.map(x => x[4]);
  const atr = new Array(n).fill(NaN);
  { let sum = 0, prev = NaN;
    for (let i = 1; i < n; i++) {
      const tr = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
      if (i <= L) { sum += tr; if (i === L) { prev = sum / L; atr[i] = prev; } }
      else { prev = (prev * (L - 1) + tr) / L; atr[i] = prev; }
    } }
  let top = NaN, bot = NaN, trend = 0;
  for (let i = 0; i < n; i++) {
    const hl2 = (h[i] + l[i]) / 2;
    if (isNaN(atr[i])) { o[i] = 0; continue; }
    if (i === SEED) { top = hl2 + atr[i] * W; bot = hl2 - atr[i] * W; }
    if (!isNaN(top)) {
      if (c[i] > top) { top = hl2 + atr[i] * W; bot = hl2 - atr[i] * W; trend = 1; }
      else if (c[i] < bot) { top = hl2 + atr[i] * W; bot = hl2 - atr[i] * W; trend = 0; }
    }
    o[i] = trend;
  }
  return o;
}
