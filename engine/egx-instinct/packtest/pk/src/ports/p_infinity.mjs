// infinity: "Infinity and Sniper by Leo" — his saved copy (pine_saved, 1393 lines), ported 6 Dec 2026 (item 81, the 20).
// Defaults: Sensitivity 2 (line 6), Filter "McGinley" (default option), Filter Strength 60. The script's own
// BUY/SELL (line 167/168) are the Keltner-based supertrend cross AND the Braid filter:
//   buy  = crossover(close, supertrend)  and ma01 > ma02 and (max(ma01,ma02,ma03) - min(...)) > atr14*0.6
//   sell = crossunder(close, supertrend) and ma02 > ma01 and same spread test
// where supertrend uses rangec = 2*(high-low) instead of ATR (keltner_channel, length 10), factor 2,
// and ma01/ma02/ma03 are McGinley averages of close/3, open/7, close/20.
// State: 1 on a BUY, 0 on a SELL, else hold.
function mcginley(src, len, n) {
  const out = new Float64Array(n).fill(NaN);
  const a = 2 / (len + 1);
  let e = null, mg = null;
  for (let i = 0; i < n; i++) {
    const s = src[i];
    if (e == null) e = s; else e = a * s + (1 - a) * e;
    mg = mg == null ? e : mg + (s - mg) / (len * Math.pow(s / mg, 4));
    out[i] = mg;
  }
  return out;
}
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const factor = Q.factor ?? 2, kel = Q.kel ?? 10, strength = Q.strength ?? 60;
  const close = new Float64Array(n), open = new Float64Array(n), rng = new Float64Array(n);
  for (let i = 0; i < n; i++) { open[i] = b[i][1]; close[i] = b[i][4]; rng[i] = 2 * (b[i][2] - b[i][3]); }
  const ma01 = mcginley(close, 3, n), ma02 = mcginley(open, 7, n), ma03 = mcginley(close, 20, n);
  // atr(14), rma sma-seeded
  const atr = new Float64Array(n).fill(NaN);
  { let prevC = null, acc = 0; const L = 14;
    for (let i = 0; i < n; i++) {
      const hi = b[i][2], lo = b[i][3], c = b[i][4];
      const tr = prevC == null ? hi - lo : Math.max(hi - lo, Math.abs(hi - prevC), Math.abs(lo - prevC));
      if (i < L) { acc += tr; if (i === L - 1) atr[i] = acc / L; } else atr[i] = (atr[i - 1] * (L - 1) + tr) / L;
      prevC = c; } }
  let pos = 0, ubPrev = null, lbPrev = null, supPrev = null;
  for (let i = 0; i < n; i++) {
    const c = close[i], rc = rng[i];
    const c1 = i ? close[i - 1] : c;
    let U = c + factor * rc, L = c - factor * rc;
    const pU = ubPrev == null ? 0 : ubPrev, pL = lbPrev == null ? 0 : lbPrev;
    L = (L > pL || c1 < pL) ? L : pL;
    U = (U < pU || c1 > pU) ? U : pU;
    ubPrev = U; lbPrev = L;
    let dir;
    if (i === 0) dir = 1;
    else if (supPrev === pU) dir = c > U ? -1 : 1;
    else dir = c < L ? 1 : -1;
    const sup = dir === -1 ? L : U;
    if (i) {
      const flt = atr[i] * strength / 100;
      const mx = Math.max(ma01[i], ma02[i], ma03[i]), mn = Math.min(ma01[i], ma02[i], ma03[i]);
      const spread = mx - mn;
      const buy = c > sup && c1 <= supPrev && ma01[i] > ma02[i] && spread > flt;
      const sell = c < sup && c1 >= supPrev && ma02[i] > ma01[i] && spread > flt;
      if (buy) pos = 1; else if (sell) pos = 0;
    }
    supPrev = sup;
    o[i] = pos;
  }
  return o;
}
