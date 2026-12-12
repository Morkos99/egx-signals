// #44/#48 Breakout Strategy (Buy & Exit Only). exit mode "Sell Signal".
// Params: L (Donchian lookback, default 20), buf (ATR buffer multiple, default 0.10), atrP (default 14).
// long on close > prior-high + buf*ATR; flat on close < prior-low - buf*ATR.
export function state(b, params) {
  const P = (typeof params === 'string' && params) ? JSON.parse(params) : (params || {});
  const L = P.L ?? 20, BUF = P.buf ?? 0.10, AP = P.atrP ?? 14;
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const atr = new Float64Array(n); let a = 0;
  for (let i = 0; i < n; i++) {
    const tr = i === 0 ? h[0] - l[0] : Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
    a = i === 0 ? tr : (a * (AP - 1) + tr) / AP; atr[i] = a;
  }
  let cur = 0;
  for (let i = L; i < n; i++) {
    let hh = -1 / 0, ll = 1 / 0;
    for (let k = i - L; k < i; k++) { hh = Math.max(hh, h[k]); ll = Math.min(ll, l[k]); }
    const buf = BUF * atr[i];
    if (!cur && c[i] > hh + buf) cur = 1; else if (cur && c[i] < ll - buf) cur = 0;
    o[i] = cur;
  }
  return o;
}
