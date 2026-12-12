// #38 Step Channel Momentum Trend [ChartPrime] - faithful port of the `trend` bool.
// pivots len=3 -> p_h/p_l (confirmed len bars later, no look-ahead), avg = (p_h+p_l)/2, band = atr(200)*0.6.
// trend := true when hl2 > avg+band, false when hl2 < avg-band, else holds.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), L = Q.len ?? 3, M = Q.mult ?? 0.6, AL = Q.atrLen ?? 200;
  const h = b.map(x => x[2]), l = b.map(x => x[3]), c = b.map(x => x[4]);
  // ATR(200) Wilder
  const atr = new Array(n).fill(NaN);
  { let sum = 0, prev = NaN;
    for (let i = 1; i < n; i++) {
      const tr = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
      if (i <= AL) { sum += tr; if (i === AL) { prev = sum / AL; atr[i] = prev; } }
      else { prev = (prev * (AL - 1) + tr) / AL; atr[i] = prev; }
    } }
  let p_h = NaN, p_l = NaN, trend = 0;
  for (let i = 0; i < n; i++) {
    const j = i - L; // pivot confirmed at bar i, located at bar j
    if (j - L >= 0 && j + L <= i) {
      let isH = true, isL = true;
      for (let k = j - L; k <= j + L; k++) { if (h[k] > h[j]) isH = false; if (l[k] < l[j]) isL = false; }
      if (isH) p_h = h[j];
      if (isL) p_l = l[j];
    }
    if (!isNaN(p_h) && !isNaN(p_l) && !isNaN(atr[i])) {
      const avg = (p_h + p_l) / 2, band = atr[i] * M, hl2 = (h[i] + l[i]) / 2;
      if (hl2 > avg + band) trend = 1; else if (hl2 < avg - band) trend = 0;
    }
    o[i] = trend;
  }
  return o;
}
