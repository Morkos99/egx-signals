// Volume Order Blocks [BigBeluga], defaults sensitivity 5 (so EMA 5 vs EMA 18), mid line on.
// On an EMA5/EMA18 cross up the indicator builds a bullish OB whose lower edge is the lowest low of the last 18 bars,
// and it removes that OB when close drops below that edge. Trend shadow uses EMA18-EMA5 above zero.
// State: long while the newest bullish OB is unmitigated (close above its lower edge); flat once close breaks it.
export function state(b, Q = {}) { const n = b.length, o = new Int8Array(n), L1 = Q.len1 ?? 5, L2 = Q.len2 ?? 18;
  const e = (l) => { const a = 2 / (l + 1); const out = new Array(n); for (let i = 0; i < n; i++) out[i] = i ? out[i - 1] + a * (b[i][4] - out[i - 1]) : b[i][4]; return out; };
  const e1 = e(L1), e2 = e(L2);
  let ob = null;
  for (let i = L2; i < n; i++) {
    const up = e1[i] > e2[i] && e1[i - 1] <= e2[i - 1];
    if (up) { let lo = Infinity; for (let j = i - L2 + 1; j <= i; j++) lo = Math.min(lo, b[j][3]); ob = { lower: lo }; }
    if (ob && b[i][4] < ob.lower) ob = null;
    o[i] = ob ? 1 : 0; }
  return o; }
