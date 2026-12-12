// #42 Combo + TrendFilter - core trend leg (composite confluence tool): supertrend-like bands
// sma(high,10) +/- 0.8*sma(atr(200),200); trend up on close crossover above upper band, down on
// crossunder below lower band. State = trend.
export function state(b) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const tr = new Float64Array(n); tr[0] = h[0] - l[0];
  for (let i = 1; i < n; i++) tr[i] = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
  const sma = (src, L) => { const r = new Float64Array(n); let s = 0; for (let i = 0; i < n; i++) { s += src[i]; if (i >= L) s -= src[i - L]; r[i] = s / Math.min(i + 1, L); } return r; };
  const atr200raw = sma(tr, 14); // ta.atr(200) approximated below with RMA(200)
  const atrR = new Float64Array(n); { let a = 0; for (let i = 0; i < n; i++) { a = i === 0 ? tr[i] : (a * 199 + tr[i]) / 200; atrR[i] = a; } }
  const atrV = sma(atrR, 200).map(x => x * 0.8);
  const smaH = sma(h, 10), smaL = sma(l, 10);
  let trend = 0;
  for (let i = 1; i < n; i++) {
    const up = smaH[i] + atrV[i], dn = smaL[i] - atrV[i];
    if (c[i] > up && c[i - 1] <= smaH[i - 1] + atrV[i - 1]) trend = 1;
    else if (c[i] < dn && c[i - 1] >= smaL[i - 1] - atrV[i - 1]) trend = 0;
    o[i] = trend;
  }
  return o;
}
