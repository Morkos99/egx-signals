// supersu: "Super Setup v1.5" — his saved copy (pine_saved, 146 lines), ported 6 Dec 2026 (item 81, the 20).
// Same signal engine as GainzAlgo with his own fixed numbers: stability 0.5, RSI 70, close vs close[6].
// The MSB lines, the 200 EMA, the VWAP and the "book profit" labels are drawing only and carry no state.
// State: 1 after a BUY until a SELL, else 0.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const stab = Q.stab ?? 0.5, rsiIdx = Q.rsiIdx ?? 70, dlen = Q.dlen ?? 6;
  let pos = 0, last = '';
  let avGain = 0, avLoss = 0, prevC = null;
  for (let i = 0; i < n; i++) {
    const c = b[i][4], op = b[i][1], hi = b[i][2], lo = b[i][3];
    const tr = prevC == null ? hi - lo : Math.max(hi - lo, Math.abs(hi - prevC), Math.abs(lo - prevC));
    if (i >= 14) {
      const ch = c - (prevC ?? c);
      const g = ch > 0 ? ch : 0, l2 = ch < 0 ? -ch : 0;
      if (i === 14) { avGain = g / 14; avLoss = l2 / 14; } else { avGain = (avGain * 13 + g) / 14; avLoss = (avLoss * 13 + l2) / 14; }
    }
    const rsi = avLoss === 0 ? 100 : 100 - 100 / (1 + avGain / avLoss);
    const stable = tr > 0 ? Math.abs(c - op) / tr > stab : false;
    if (i >= Math.max(1, dlen)) {
      const po = b[i - 1][1], pc = b[i - 1][4];
      const bull = pc < po && c > op && c > po && stable && i >= 15 && rsi < rsiIdx && c < b[i - dlen][4];
      const bear = pc > po && c < op && c < po && stable && i >= 15 && rsi > 100 - rsiIdx && c > b[i - dlen][4];
      if (bull && last !== 'buy') { pos = 1; last = 'buy'; }
      else if (bear && last !== 'sell') { pos = 0; last = 'sell'; }
    }
    o[i] = pos;
    prevC = c;
  }
  return o;
}
