// elte: "ELTE SMART" — his saved copy (pine_saved, 1110 lines), ported 6 Dec 2026 (item 81, the 20).
// Defaults: Strategy "Normal", Show signals on, every filter off (smart/consolidation/high-volume/trend-cloud),
// Auto Sensitivity ON. With those, the script's own BUY/SELL (line 528/529) are exactly
// ta.crossover / ta.crossunder of close against supertrend(ohlc4, factor, 10), where factor comes from the
// auto-sensitivity table: EWMA volatility (period 10, annual 365) against bands built from its own SMA 55.
// State: 1 on a BUY cross, 0 on a SELL cross, else hold.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const per = Q.per ?? 10, malen = Q.malen ?? 55, stLen = Q.stLen ?? 10, annual = Q.annual ?? 365;
  const sqrtAnnual = Math.sqrt(annual) * 100, lambda = (per - 1) / (per + 1);
  // EWMA volatility of log returns
  const hv = new Float64Array(n).fill(NaN);
  let v = null;
  for (let i = 1; i < n; i++) {
    const lr = Math.log(b[i][4] / b[i - 1][4]);
    const sq = lr * lr;
    v = lambda * (v == null ? sq : v) + (1 - lambda) * sq;
    hv[i] = sqrtAnnual * Math.sqrt(v);
  }
  // SMA 55 of Hv
  const avg = new Float64Array(n).fill(NaN);
  let sum = 0, cnt = 0;
  for (let i = 1; i < n; i++) {
    if (Number.isFinite(hv[i])) { sum += hv[i]; cnt++; }
    if (cnt > malen) { sum -= hv[i - malen]; cnt = malen; }
    if (cnt === malen) avg[i] = sum / malen;
  }
  // ATR(10) on ohlc4-less true range (ta.atr uses true range of high/low/prev close)
  const atr = new Float64Array(n).fill(NaN);
  let prevC = null, acc = 0;
  for (let i = 0; i < n; i++) {
    const hi = b[i][2], lo = b[i][3], c = b[i][4];
    const tr = prevC == null ? hi - lo : Math.max(hi - lo, Math.abs(hi - prevC), Math.abs(lo - prevC));
    if (i < stLen) { acc += tr; if (i === stLen - 1) atr[i] = acc / stLen; }
    else atr[i] = (atr[i - 1] * (stLen - 1) + tr) / stLen;
    prevC = c;
  }
  let pos = 0, ubPrev = null, lbPrev = null, supPrev = null;
  for (let i = 0; i < n; i++) {
    const a = atr[i], src = (b[i][1] + b[i][2] + b[i][3] + b[i][4]) / 4;
    if (!Number.isFinite(a)) { o[i] = 0; continue; }
    // auto sensitivity
    let f = 3.5;
    const H = hv[i], A = avg[i];
    if (Number.isFinite(H) && Number.isFinite(A)) {
      const maa = A / 100 * 140, mab = A / 100 * 180, mac = A / 100 * 240, mad = A / 100 * 60, mae = A / 100 * 20;
      if (H < maa && H > A) f = 3.15;
      else if (H < mab && H > maa) f = 3.5;
      else if (H < mac && H > mab) f = 3.6;
      else if (H > mac) f = 4;
      else if (H < maa && H > mad) f = 3;
      else if (H < mad && H > mae) f = 2.85;
      else if (H < mae) f = 3;
      else f = 0; // volatility left at 0.0 in the source when no band matched
    }
    let U = src + f * a, L = src - f * a;
    const c1 = i ? b[i - 1][4] : b[i][4];
    const pU = ubPrev == null ? 0 : ubPrev, pL = lbPrev == null ? 0 : lbPrev;
    L = (L > pL || c1 < pL) ? L : pL;
    U = (U < pU || c1 > pU) ? U : pU;
    ubPrev = U; lbPrev = L;
    const c = b[i][4];
    let dir;
    if (supPrev == null) dir = c > U ? 1 : -1;
    else if (supPrev === pU) dir = c > U ? 1 : -1;
    else dir = c < L ? -1 : 1;
    const sup = dir === 1 ? L : U;
    if (i) {
      const cPrev = b[i - 1][4];
      if (c > sup && cPrev <= supPrev) pos = 1;
      else if (c < sup && cPrev >= supPrev) pos = 0;
    }
    supPrev = sup;
    o[i] = pos;
  }
  return o;
}
