// #21 FREE ALGOs [AI Signals Platinum] sensitivity Low: supertrend(close, 5, 11), filter sma13.
// Long on close crossing above ST line with close >= sma13; flat on cross below with close <= sma13.
export function state(b) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const atr = new Float64Array(n); let a = 0;
  for (let i = 0; i < n; i++) { const tr = i ? Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])) : h[i] - l[i]; a = i ? (a * 10 + tr) / 11 : tr; atr[i] = a; }
  let pU = NaN, pD = NaN, pS = NaN, dir = 1;
  const stl = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let up = c[i] + 5 * atr[i], lo = c[i] - 5 * atr[i];
    if (i) { lo = (lo > pD || c[i - 1] < pD) ? lo : pD; up = (up < pU || c[i - 1] > pU) ? up : pU; }
    if (i) { if (pS === pU) dir = c[i] > up ? -1 : 1; else dir = c[i] < lo ? 1 : -1; }
    pU = up; pD = lo; pS = dir === -1 ? lo : up; stl[i] = pS;
  }
  const sma13 = new Float64Array(n); let s = 0;
  for (let i = 0; i < n; i++) { s += c[i] - (i >= 13 ? c[i - 13] : 0); sma13[i] = s / Math.min(i + 1, 13); }
  let cur = 0;
  for (let i = 1; i < n; i++) {
    if (c[i - 1] <= stl[i - 1] && c[i] > stl[i] && c[i] >= sma13[i]) cur = 1;
    else if (c[i - 1] >= stl[i - 1] && c[i] < stl[i] && c[i] <= sma13[i]) cur = 0;
    o[i] = cur;
  }
  return o;
}
