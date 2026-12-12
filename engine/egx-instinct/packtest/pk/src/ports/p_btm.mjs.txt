// btm: "BTM" — his saved copy (pine_saved/BTM, 63 lines), ported 6 Dec 2026 (item 81, the 20).
// SuperBollingerTrend: bands = sma(high,12)+stdev(high,12)*2 and sma(low,12)-stdev(low,12)*2.
// The trend line s walks to the band it is allowed to move to; a close crossing it flips the state.
// His MA filter is on by default (close above SMA20 for a long, below for a short).
// State: 1 after a BUY until a SELL, else 0.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const prd = Q.prd ?? 12, mult = Q.mult ?? 2.0, maLen = Q.maLen ?? 20, useMA = Q.useMA ?? true;
  const s = new Float64Array(n);
  let pos = 0;
  for (let i = 0; i < n; i++) {
    const c = b[i][4];
    if (i < prd - 1) { s[i] = 0; o[i] = 0; continue; }
    let sh = 0, sl = 0;
    for (let k = i - prd + 1; k <= i; k++) { sh += b[k][2]; sl += b[k][3]; }
    const mh = sh / prd, ml = sl / prd;
    let vh = 0, vl = 0;
    for (let k = i - prd + 1; k <= i; k++) { vh += (b[k][2] - mh) ** 2; vl += (b[k][3] - ml) ** 2; }
    const bbup = mh + Math.sqrt(vh / prd) * mult, bbdn = ml - Math.sqrt(vl / prd) * mult;
    const prevS = i ? s[i - 1] : 0;
    const pc = i ? b[i - 1][4] : c;
    const crossUp = c > prevS && pc <= prevS, crossDn = c < prevS && pc >= prevS;
    let cur = c > prevS ? Math.max(prevS, bbdn) : c < prevS ? Math.min(prevS, bbup) : 0;
    if (crossUp) cur = bbdn; else if (crossDn) cur = bbup;
    s[i] = cur;
    let ma = 0;
    if (useMA) { let sum = 0; for (let k = Math.max(0, i - maLen + 1); k <= i; k++) sum += b[k][4]; ma = sum / Math.min(i + 1, maLen); }
    const longC = c > s[i] && pc <= prevS && (!useMA || c > ma);
    const shortC = c < s[i] && pc >= prevS && (!useMA || c < ma);
    if (longC) pos = 1; else if (shortC) pos = 0;
    o[i] = pos;
  }
  return o;
}
