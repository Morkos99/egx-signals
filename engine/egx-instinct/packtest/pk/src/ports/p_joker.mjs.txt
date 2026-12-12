// joker: "Joker [LuxAlgo]" — his saved copy (pine_saved, 1013 lines), ported 6 Dec 2026 (item 81, the 20).
// His defaults: Presets "All Signals", Sensitivity 3.1, Signal Tuner 25, and every signal filter off
// (the script's own `none = close > 0`, so the filters pass). In that preset the signal is exactly the
// script's own supertrend: BUY on close crossing above it, SELL on close crossing below.
// The Strong+ filters (MACD, EMA150/250, HMA55, Donchian) only apply in the other presets and are not used here.
// State: 1 after a BUY until a SELL, else 0.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const factor = Q.factor ?? 3.1, len = Q.len ?? 25;
  const atr = new Float64Array(n);
  let prevC = null, sum = 0;
  for (let i = 0; i < n; i++) {
    const hi = b[i][2], lo = b[i][3], c = b[i][4];
    const tr = prevC == null ? hi - lo : Math.max(hi - lo, Math.abs(hi - prevC), Math.abs(lo - prevC));
    if (i < len) { sum += tr; atr[i] = i === len - 1 ? sum / len : NaN; } else atr[i] = (atr[i - 1] * (len - 1) + tr) / len;
    prevC = c;
  }
  const ub = new Float64Array(n), lb = new Float64Array(n), sup = new Float64Array(n);
  let pos = 0;
  for (let i = 0; i < n; i++) {
    const c = b[i][4], c1 = i ? b[i - 1][4] : c, a = atr[i];
    if (!Number.isFinite(a)) { o[i] = 0; continue; }
    let U = c + factor * a, L = c - factor * a;
    const pU = i ? ub[i - 1] : 0, pL = i ? lb[i - 1] : 0;
    L = (L > pL || c1 < pL) ? L : pL;
    U = (U < pU || c1 > pU) ? U : pU;
    ub[i] = U; lb[i] = L;
    let dir;
    if (i === 0) dir = 1;
    else if (sup[i - 1] === pU) dir = c > U ? 1 : -1;
    else dir = c < L ? -1 : 1;
    sup[i] = dir === 1 ? L : U;
    if (i) {
      if (c > sup[i] && c1 <= sup[i - 1]) pos = 1;
      else if (c < sup[i] && c1 >= sup[i - 1]) pos = 0;
    }
    o[i] = pos;
  }
  return o;
}
