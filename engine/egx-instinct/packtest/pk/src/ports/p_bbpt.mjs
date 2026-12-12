// bbpt = BULL BEAR POWER TREND [Dreadblitz] - src/pine_sources/BBPT__...txt (Pine v4, study).
// Rule approved by the owner 6 Dec 2026 (DECISIONS item 76): long while the trend line is above zero,
// exit when it goes below. Nothing else: no +/-2 band, no extra filter, no other condition.
// Trend = (close - lowest(low,50))/atr(5) - (highest(high,50) - close)/atr(5); atr = rma(tr,5) as in Pine.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), L = Q.len ?? 50, A = Q.atr ?? 5;
  const h = b.map(x => x[2]), l = b.map(x => x[3]), c = b.map(x => x[4]);
  const tr = b.map((x, i) => i === 0 ? x[2] - x[3]
    : Math.max(x[2] - x[3], Math.abs(x[2] - c[i - 1]), Math.abs(x[3] - c[i - 1])));
  const atr = new Array(n).fill(NaN);
  { let sum = 0, prev = NaN;
    for (let i = 0; i < n; i++) {
      if (i < A) { sum += tr[i]; if (i === A - 1) { prev = sum / A; atr[i] = prev; } }
      else { prev = (prev * (A - 1) + tr[i]) / A; atr[i] = prev; }
    } }
  let trend = 0;
  for (let i = 0; i < n; i++) {
    if (i < L - 1 || !isFinite(atr[i]) || atr[i] <= 0) { o[i] = trend; continue; }
    let hh = -Infinity, ll = Infinity;
    for (let j = i - L + 1; j <= i; j++) { if (h[j] > hh) hh = h[j]; if (l[j] < ll) ll = l[j]; }
    const T = (c[i] - ll) / atr[i] - (hh - c[i]) / atr[i];
    trend = T > 0 ? 1 : 0;
    o[i] = trend;
  }
  return o;
}
