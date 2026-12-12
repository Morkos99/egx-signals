// OrderBlocks Sonarlab (ClayeWeight / vuetratrading). Ported rule, declared:
// momentum pc = (open-open[4])/open[4]*100. A bullish OB is created when pc crosses above +0.28 (sens input 28/100),
// and it is the first red candle (close<open) found in bars 4..15 back; its top/bottom are that candle's high/low.
// Entry rule: long once price trades into the newest bullish OB (low <= OB top).
// Exit rule: flat when the previous close is below that OB's bottom (the "Close" mitigation input).
// Only the newest bullish OB is tracked, because stacking every OB leaves the state almost always long.
export function state(b, Q = {}) { const n = b.length, o = new Int8Array(n), SENS = Q.sens ?? 0.28;
  const pc = new Array(n).fill(0); for (let i = 4; i < n; i++) pc[i] = (b[i][1] - b[i - 4][1]) / b[i - 4][1] * 100;
  let ob = null, armed = false, pos = 0, lastCross = -1e9;
  for (let i = 0; i < n; i++) {
    const up = i > 0 && pc[i] > SENS && pc[i - 1] <= SENS;
    if (up && i - lastCross > 5) { lastCross = i;
      for (let j = 4; j <= 15; j++) { const k = i - j; if (k < 0) break; if (b[k][4] < b[k][1]) { ob = { top: b[k][2], bot: b[k][3] }; armed = true; break; } } }
    if (ob) {
      if (armed && b[i][3] <= ob.top) { pos = 1; armed = false; }
      const prevC = i ? b[i - 1][4] : b[i][4];
      if (prevC < ob.bot) { pos = 0; ob = null; }
    }
    o[i] = pos; }
  return o; }
