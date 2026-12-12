// #55 %R Trend Exhaustion [upslidedown] - port of the exhaustion regime.
// fast %R(21) smoothed ema7, slow %R(112) smoothed ema3; overbought when both >= -20, oversold when both <= -80.
// state = 1 in the overbought (strong) regime, 0 in the oversold regime, holds in between.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const FL = Q.fastLen ?? 21, FS = Q.fastSmooth ?? 7, SL = Q.slowLen ?? 112, SS = Q.slowSmooth ?? 3, TH = Q.threshold ?? 20;
  const h = b.map(x => x[2]), l = b.map(x => x[3]), c = b.map(x => x[4]);
  const ema = (a, L) => { const r = new Array(a.length).fill(NaN), k = 2 / (L + 1); let e = NaN;
    for (let i = 0; i < a.length; i++) { if (isNaN(a[i])) continue; e = isNaN(e) ? a[i] : a[i] * k + e * (1 - k); r[i] = e; } return r; };
  const pctR = (L) => { const r = new Array(n).fill(NaN);
    for (let i = L - 1; i < n; i++) {
      let mx = -Infinity, mn = Infinity;
      for (let k = i - L + 1; k <= i; k++) { mx = Math.max(mx, h[k]); mn = Math.min(mn, l[k]); }
      const d = mx - mn; r[i] = d === 0 ? 0 : 100 * (c[i] - mx) / d;
    } return r; };
  const s = FS > 1 ? ema(pctR(FL), FS) : pctR(FL);
  const sl = SS > 1 ? ema(pctR(SL), SS) : pctR(SL);
  let cur = 0;
  for (let i = 0; i < n; i++) {
    if (isNaN(s[i]) || isNaN(sl[i])) { o[i] = 0; continue; }
    const ob = s[i] >= -TH && sl[i] >= -TH;
    const os = s[i] <= -100 + TH && sl[i] <= -100 + TH;
    if (ob) cur = 1; else if (os) cur = 0;
    o[i] = cur;
  }
  return o;
}
