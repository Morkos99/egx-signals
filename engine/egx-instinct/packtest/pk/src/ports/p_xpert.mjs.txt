// xpert: "Xpert Algo (v4.0)" — his saved copy (pine_saved, 1225 lines), ported 6 Dec 2026 (item 81, the 20).
// Defaults: Presets is hard-coded "All Signals" in the source (line 46), Sensitivity 2.4, Signal Tuner 10,
// Signal Mode "Trending Signals [Mode]" (line 48) which turns on the ADX>20 filter. So the script's own
// BUY/SELL (line 350/351) are: ta.crossover/crossunder(close, supertrend(close, 2.4, 10)) AND adx(14) > 20.
// State: 1 on a BUY, 0 on a SELL, else hold.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const factor = Q.factor ?? 2.4, len = Q.len ?? 10, adxLen = Q.adxLen ?? 14, adxMin = Q.adxMin ?? 20;
  // ATR (rma of true range, sma-seeded)
  const atr = new Float64Array(n).fill(NaN);
  let prevC = null, acc = 0;
  for (let i = 0; i < n; i++) {
    const hi = b[i][2], lo = b[i][3], c = b[i][4];
    const tr = prevC == null ? hi - lo : Math.max(hi - lo, Math.abs(hi - prevC), Math.abs(lo - prevC));
    if (i < len) { acc += tr; if (i === len - 1) atr[i] = acc / len; }
    else atr[i] = (atr[i - 1] * (len - 1) + tr) / len;
    prevC = c;
  }
  // ADX(14) exactly as ta.dmi builds it
  const adx = new Float64Array(n).fill(NaN);
  {
    const L = adxLen;
    const rma = (arr, from) => { const out = new Float64Array(n).fill(NaN); let s = 0, c = 0, p = null;
      for (let i = from; i < n; i++) { if (c < L) { s += arr[i]; c++; if (c === L) { out[i] = s / L; p = out[i]; } }
        else { out[i] = (p * (L - 1) + arr[i]) / L; p = out[i]; } } return out; };
    const trA = new Float64Array(n).fill(NaN), pdA = new Float64Array(n).fill(NaN), mdA = new Float64Array(n).fill(NaN);
    for (let i = 1; i < n; i++) {
      const hi = b[i][2], lo = b[i][3], pc = b[i - 1][4];
      trA[i] = Math.max(hi - lo, Math.abs(hi - pc), Math.abs(lo - pc));
      const up = hi - b[i - 1][2], dn = b[i - 1][3] - lo;
      pdA[i] = up > dn && up > 0 ? up : 0;
      mdA[i] = dn > up && dn > 0 ? dn : 0;
    }
    const tr = rma(trA, 1), pd = rma(pdA, 1), md = rma(mdA, 1);
    const dx = new Float64Array(n).fill(NaN);
    for (let i = 0; i < n; i++) {
      if (!Number.isFinite(tr[i]) || tr[i] === 0) continue;
      const p = 100 * pd[i] / tr[i], m = 100 * md[i] / tr[i], s = p + m;
      if (s !== 0) dx[i] = 100 * Math.abs(p - m) / s;
    }
    let s = 0, c = 0, p = null;
    for (let i = 0; i < n; i++) {
      if (!Number.isFinite(dx[i])) continue;
      if (c < L) { s += dx[i]; c++; if (c === L) { adx[i] = s / L; p = adx[i]; } }
      else { adx[i] = (p * (L - 1) + dx[i]) / L; p = adx[i]; }
    }
  }
  let pos = 0, ubPrev = null, lbPrev = null, supPrev = null;
  for (let i = 0; i < n; i++) {
    const a = atr[i];
    if (!Number.isFinite(a)) { o[i] = 0; continue; }
    const src = b[i][4], c1 = i ? b[i - 1][4] : b[i][4];
    let U = src + factor * a, L = src - factor * a;
    const pU = ubPrev == null ? 0 : ubPrev, pL = lbPrev == null ? 0 : lbPrev;
    L = (L > pL || c1 < pL) ? L : pL;
    U = (U < pU || c1 > pU) ? U : pU;
    ubPrev = U; lbPrev = L;
    let dir;
    if (supPrev == null || supPrev === pU) dir = src > U ? 1 : -1;
    else dir = src < L ? -1 : 1;
    const sup = dir === 1 ? L : U;
    const ok = Number.isFinite(adx[i]) && adx[i] > adxMin;
    if (i) {
      if (ok && src > sup && c1 <= supPrev) pos = 1;
      else if (ok && src < sup && c1 >= supPrev) pos = 0;
    }
    supPrev = sup;
    o[i] = pos;
  }
  return o;
}
