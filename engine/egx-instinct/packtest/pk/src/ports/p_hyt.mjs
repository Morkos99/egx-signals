// #9 HyperTrend [LuxAlgo] (tringveo variant) - core trend signal only.
// APPROXIMATION (item 66): the study is heavily multi-timeframe - its signal filters read
// request.security on 1/3/5/10/15/30/60/120/240/720/1440-minute EMA200 and lower-TF arrays,
// which a daily bar set cannot reproduce. On daily we keep the core:
//   supertrend(close, sensitivity=3.1, STuner=25) and state = supertrend direction
//   (source: bull = ta.crossover(close, supertrend), bear = ta.crossunder(close, supertrend),
//    trigger = barssince(bull) < barssince(bear), i.e. long after a bull cross until a bear cross).
// MTF filters (confBull/confBear strength grading) are dropped - recorded as approximation.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const F = Q.sensitivity ?? 3.1, L = Q.stuner ?? 25;
  // ta.atr(L) = RMA of true range, seeded with the SMA of the first L ranges
  const tr = new Array(n).fill(NaN);
  for (let i = 1; i < n; i++) tr[i] = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
  const atr = new Array(n).fill(NaN);
  { let sum = 0, prev = NaN;
    for (let i = 1; i < n; i++) {
      if (i <= L) { sum += tr[i]; if (i === L) { prev = sum / L; atr[i] = prev; } }
      else { prev = (prev * (L - 1) + tr[i]) / L; atr[i] = prev; }
    } }
  let up = NaN, dn = NaN, st = NaN, dir = 0;
  for (let i = 0; i < n; i++) {
    if (isNaN(atr[i])) { o[i] = 0; continue; }
    const upperBand = c[i] + F * atr[i], lowerBand = c[i] - F * atr[i];
    const prevLower = isNaN(dn) ? lowerBand : dn, prevUpper = isNaN(up) ? upperBand : up;
    const lb = (lowerBand > prevLower || c[i - 1] < prevLower) ? lowerBand : prevLower;
    const ub = (upperBand < prevUpper || c[i - 1] > prevUpper) ? upperBand : prevUpper;
    if (st === prevUpper || isNaN(st)) dir = c[i] > ub ? 1 : -1;
    else dir = c[i] < lb ? -1 : 1;
    st = dir === 1 ? lb : ub;
    up = ub; dn = lb;
    o[i] = dir === 1 ? 1 : 0;
  }
  return o;
}
