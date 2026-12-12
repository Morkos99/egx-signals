// #50 Liquidity Trail Matrix [WillyAlgoTrader] - Balanced preset: ATR13, base 4.0 step 0.25 (bands 4/5/5.5/6),
// flip on close crossing band 3 trail. Exact trailing mechanics ported. State = trend (1=long).
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const tr = new Float64Array(n); tr[0] = h[0] - l[0];
  for (let i = 1; i < n; i++) tr[i] = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
  const atr = new Float64Array(n); { let a = 0; for (let i = 0; i < n; i++) { a = i === 0 ? tr[i] : (a * 12 + tr[i]) / 13; atr[i] = a; } }
  const base = Q.baseMultInput ?? 4.0, step = 0.25;
  const m = [base, base * (1 + step), base * (1 + 2 * step), base * (1 + 3 * step)];
  let ts = [NaN, NaN, NaN, NaN], trend = 1;
  for (let i = 0; i < n; i++) {
    const a = atr[i], src = c[i];
    const up = m.map(x => src - a * x), dn = m.map(x => src + a * x);
    const flipPrev = ts[2]; // band 3
    if (trend === 1) {
      if (!isNaN(flipPrev) && src < flipPrev) { trend = -1; ts = dn.slice(); }
      else ts = ts.map((x, k) => Math.max(up[k], isNaN(x) ? up[k] : x));
    } else {
      if (!isNaN(flipPrev) && src > flipPrev) { trend = 1; ts = up.slice(); }
      else ts = ts.map((x, k) => Math.min(dn[k], isNaN(x) ? dn[k] : x));
    }
    o[i] = trend === 1 ? 1 : 0;
  }
  return o;
}
