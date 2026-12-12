// gainz: "GainzAlgo V2 [Alpha]" — his saved copy (pine_saved, 87 lines), ported 6 Dec 2026 (item 81, the 20).
// BUY = bullish engulfing + a stable candle (|close-open|/TR > 0.7) + RSI14 < 80 + close below close[10].
// SELL = the mirror image. Repeating signals are disabled in his copy, so a BUY needs the last signal to be a SELL.
// The TP/SL labels are drawing only and carry no state. State: 1 after a BUY until a SELL, else 0.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const stab = Q.stab ?? 0.7, rsiIdx = Q.rsiIdx ?? 80, dlen = Q.dlen ?? 10;
  let pos = 0, last = '';
  let gain = 0, loss = 0, avGain = 0, avLoss = 0;
  let prevC = null;
  for (let i = 0; i < n; i++) {
    const c = b[i][4], op = b[i][1], hi = b[i][2], lo = b[i][3];
    const tr = prevC == null ? hi - lo : Math.max(hi - lo, Math.abs(hi - prevC), Math.abs(lo - prevC));
    if (i >= 14) {
      const ch = c - (prevC ?? c);
      gain = ch > 0 ? ch : 0; loss = ch < 0 ? -ch : 0;
      if (i === 14) { avGain = gain / 14; avLoss = loss / 14; }
      else { avGain = (avGain * 13 + gain) / 14; avLoss = (avLoss * 13 + loss) / 14; }
    }
    const rsi = avLoss === 0 ? 100 : 100 - 100 / (1 + avGain / avLoss);
    const stable = tr > 0 ? Math.abs(c - op) / tr > stab : false;
    if (i >= Math.max(1, dlen)) {
      const po = b[i - 1][1], pc = b[i - 1][4];
      const bullEng = pc < po && c > op && c > po;
      const bearEng = pc > po && c < op && c < po;
      const bull = bullEng && stable && i >= 15 && rsi < rsiIdx && c < b[i - dlen][4];
      const bear = bearEng && stable && i >= 15 && rsi > 100 - rsiIdx && c > b[i - dlen][4];
      if (bull && last !== 'buy') { pos = 1; last = 'buy'; }
      else if (bear && last !== 'sell') { pos = 0; last = 'sell'; }
    }
    o[i] = pos;
    prevC = c;
  }
  return o;
}
