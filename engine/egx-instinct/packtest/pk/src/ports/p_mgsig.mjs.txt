// #31 MG signal: MagicTrend (CCI21, ATR14, mult 0.5/0.75) + Chandelier Exit (2, 1.85, useClose).
// APPROXIMATION combination (indicator has no entries): long when close > both MagicTrends and CE dir long;
// flat when close < both MagicTrends and CE dir short; hold otherwise.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const hl2 = c.map((x, i) => (h[i] + l[i]) / 2);
  const atr14 = new Float64Array(n); let a = 0;
  for (let i = 0; i < n; i++) { const tr = i ? Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])) : h[i] - l[i]; a = i ? (a * 13 + tr) / 14 : tr; atr14[i] = a; }
  // CCI 21 on close
  const cci = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (i < 20) { cci[i] = 0; continue; }
    let m = 0; for (let k = i - 20; k <= i; k++) m += c[k]; m /= 21;
    let md = 0; for (let k = i - 20; k <= i; k++) md += Math.abs(c[k] - m); md /= 21;
    cci[i] = md ? (c[i] - m) / (0.015 * md) : 0;
  }
  const mt = (coff) => {
    const r = new Float64Array(n); r[0] = hl2[0];
    for (let i = 1; i < n; i++) {
      const upT = hl2[i] - atr14[i] * coff, dnT = hl2[i] + atr14[i] * coff;
      r[i] = cci[i] >= 0 ? Math.max(upT, upT < r[i - 1] ? r[i - 1] : upT) : (dnT > r[i - 1] ? r[i - 1] : dnT);
      r[i] = cci[i] >= 0 ? (upT < r[i - 1] ? r[i - 1] : upT) : (dnT > r[i - 1] ? r[i - 1] : dnT);
    }
    return r;
  };
  const mt1 = mt(0.5), mt2 = mt(Q.mult2 ?? 0.75);
  // Chandelier Exit (2, 1.85, useClose=true)
  const atr2 = new Float64Array(n); let a2 = 0;
  for (let i = 0; i < n; i++) { const tr = i ? Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])) : h[i] - l[i]; a2 = i ? (a2 * 1 + tr) / 2 : tr; atr2[i] = a2 * 1.85; }
  let dir = 1, pLS = NaN, pSS = NaN;
  const ce = new Int8Array(n).fill(1);
  for (let i = 0; i < n; i++) {
    let ls = Math.max(c[i], i ? c[i - 1] : c[i]) - atr2[i], ss = Math.min(c[i], i ? c[i - 1] : c[i]) + atr2[i];
    if (i) { ls = c[i - 1] > pLS ? Math.max(ls, pLS) : ls; ss = c[i - 1] < pSS ? Math.min(ss, pSS) : ss; }
    if (i) { if (c[i] > pSS) dir = 1; else if (c[i] < pLS) dir = -1; }
    pLS = ls; pSS = ss; ce[i] = dir;
  }
  let cur = 0;
  for (let i = 1; i < n; i++) {
    if (c[i] > mt1[i] && c[i] > mt2[i] && ce[i] === 1) cur = 1;
    else if (c[i] < mt1[i] && c[i] < mt2[i] && ce[i] === -1) cur = 0;
    o[i] = cur;
  }
  return o;
}
