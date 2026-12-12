// ultra: "Ultra Algo" — his saved copy (pine_saved, 541 lines), ported 6 Dec 2026 (item 81, the 20).
// A trailing trend line: mid of the p-bar highest/lowest plus an ATR x mult epsilon. The line ratchets up or down
// when the source breaks it, and the last signal (B/S) is the state. His mode "Type A" means strict crossovers;
// with the script's own "or src > m+eps" the condition is simply src above/below the band.
// State: 1 while the last signal is a BUY, 0 after a SELL.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const p = Q.p ?? 180, atrP = Q.atrP ?? 155, mult = Q.mult ?? 2.1;
  // ATR(atrP)
  const atr = new Float64Array(n);
  let prevC = null, sum = 0;
  for (let i = 0; i < n; i++) {
    const hi = b[i][2], lo = b[i][3], c = b[i][4];
    const tr = prevC == null ? hi - lo : Math.max(hi - lo, Math.abs(hi - prevC), Math.abs(lo - prevC));
    if (i < atrP) { sum += tr; atr[i] = i === atrP - 1 ? sum / atrP : NaN; } else atr[i] = (atr[i - 1] * (atrP - 1) + tr) / atrP;
    prevC = c;
  }
  let m = NaN, ls = 0;
  for (let i = 0; i < n; i++) {
    const c = b[i][4];
    if (i < p) { o[i] = 0; continue; }
    let hh = -Infinity, ll = Infinity;
    for (let k = i - p + 1; k <= i; k++) { if (b[k][4] > hh) hh = b[k][4]; if (b[k][4] < ll) ll = b[k][4]; }
    const mid = (hh + ll) / 2;
    if (!Number.isFinite(m) || i <= p) m = mid;
    const a = atr[i - 1];
    if (!Number.isFinite(a)) { o[i] = ls; continue; }
    const eps = mult * a;
    const up = c > m + eps, down = c < m - eps;
    if (up) ls = 1; else if (down) ls = 0;
    // line update (same order as the script)
    if (up || down) { if (m === mid) m = m; else m = up ? m + eps : m - eps; }
    o[i] = ls;
  }
  return o;
}
