// profitm: "Indicator [Profit Machine + Buy Sell]" — his saved copy (pine_saved, 70 lines), ported 6 Dec 2026 (item 81, the 20).
// The signal is the UT-Bot rule with his numbers: ATR(30) x 2 trailing stop, and BUY when close crosses above it,
// SELL when close crosses below. The PMI block (bfr/bfrC) is a plotted line with no signal, so it carries no state.
// Heikin-Ashi is off in his copy, so the source is the plain close. State: 1 after a BUY until a SELL, else 0.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const mult = Q.mult ?? 2, atrLen = Q.atrLen ?? 30;
  const atr = new Float64Array(n);
  let prevC = null, sum = 0;
  for (let i = 0; i < n; i++) {
    const hi = b[i][2], lo = b[i][3], c = b[i][4];
    const tr = prevC == null ? hi - lo : Math.max(hi - lo, Math.abs(hi - prevC), Math.abs(lo - prevC));
    if (i < atrLen) { sum += tr; atr[i] = i === atrLen - 1 ? sum / atrLen : NaN; }
    else atr[i] = (atr[i - 1] * (atrLen - 1) + tr) / atrLen;
    prevC = c;
  }
  let stop = NaN, pos = 0;
  for (let i = 0; i < n; i++) {
    const c = b[i][4], pc = i ? b[i - 1][4] : c;
    const a = atr[i];
    if (!Number.isFinite(a)) { o[i] = 0; continue; }
    const nLoss = mult * a;
    const ps = Number.isFinite(stop) ? stop : 0, ps1 = Number.isFinite(stop) ? stop : 0;
    if (c > ps && pc > ps1) stop = Math.max(ps, c - nLoss);
    else if (c < ps && pc < ps1) stop = Math.min(ps, c + nLoss);
    else if (c > ps) stop = c - nLoss;
    else stop = c + nLoss;
    const above = c > stop && pc <= ps1;
    const below = c < stop && pc >= ps1;
    if (c > stop && above) pos = 1;
    else if (c < stop && below) pos = 0;
    o[i] = pos;
  }
  return o;
}
