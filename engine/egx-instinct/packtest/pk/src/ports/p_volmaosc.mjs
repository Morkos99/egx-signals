// Volume MAs Oscillator, Trend mode, defaults: EMA 30 of (source*volume)/EMA(volume), bands on price_diff
// with stdev 27, smoothing 0.8, positive multiplier 1.8, negative -0.85.
// State: long once price_diff is above the smoothed upper band, held until price_diff falls below the lower band.
export function state(b, Q = {}) { const n = b.length, o = new Int8Array(n), L = Q.len ?? 30, BL = Q.bl ?? 27, SM = Q.sm ?? 0.8, PBM = Q.pbm ?? 1.8, NBM = Q.nbm ?? -0.85;
  const a = 2 / (L + 1); let num = 0, den = 0, ma = NaN;
  const pd = new Array(n).fill(0), ub = new Array(n).fill(0), lb = new Array(n).fill(0);
  for (let i = 0; i < n; i++) { const v = b[i][5] || 0, s = b[i][4];
    num = i ? num + a * (s * v - num) : s * v; den = i ? den + a * (v - den) : v;
    ma = den ? num / den : s; pd[i] = ((s - ma) / ma) * 100; }
  let u = 0, l = 0, pos = 0;
  for (let i = 0; i < n; i++) { if (i < BL) { o[i] = 0; continue; }
    let m = 0; for (let j = i - BL + 1; j <= i; j++) m += pd[j]; m /= BL;
    let vv = 0; for (let j = i - BL + 1; j <= i; j++) vv += (pd[j] - m) ** 2; const sd = Math.sqrt(vv / BL);
    const ur = sd * PBM, lr = sd * NBM;
    u = i ? ur * SM + u * (1 - SM) : ur; l = i ? lr * SM + l * (1 - SM) : lr;
    ub[i] = u; lb[i] = l;
    if (pd[i] > u) pos = 1; else if (pd[i] < l) pos = 0;
    o[i] = pos; }
  return o; }
