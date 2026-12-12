// #49 Bayesian Trend [ChartPrime] hlc3 60/20/10. State: long when posterior > 0.52, flat when < 0.48.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const src = c.map((x, i) => (h[i] + l[i] + x) / 3);
  const v = b.map(x => x[5] || 0);
  const ema = (s, L) => { const a = 2 / (L + 1), r = new Float64Array(n); r[0] = s[0]; for (let i = 1; i < n; i++) r[i] = r[i - 1] + a * (s[i] - r[i - 1]); return r; };
  const sma = (s, L) => { const r = new Float64Array(n); let q = 0; for (let i = 0; i < n; i++) { q += s[i] - (i >= L ? s[i - L] : 0); r[i] = q / Math.min(i + 1, L); } return r; };
  const vwma = (s, L) => { const r = new Float64Array(n); let s1 = 0, s2 = 0; for (let i = 0; i < n; i++) { s1 += s[i] * v[i] - (i >= L ? s[i - L] * v[i - L] : 0); s2 += v[i] - (i >= L ? v[i - L] : 0); r[i] = s2 ? s1 / s2 : s[i]; } return r; };
  const dema = (s, L) => { const e1 = ema(s, L), e2 = ema(e1, L); return ema(e1.map((x, i) => 2 * x - e2[i]), L); };
  const L = Q.length ?? 60, LF = 40, G = 10;
  const sig = (ma) => { const r = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 10; k++) { const j = i - (G - k); if (j >= 0 && src[i] >= ma[j]) s += (10 - k) / 10; } r[i] = s; } return ema(r, 4); };
  const mas = [ema(src, L), sma(src, L), dema(src, L), vwma(src, L)];
  const fas = [ema(src, LF), sma(src, LF), dema(src, LF), vwma(src, LF)];
  const st = mas.map(sig), sf = fas.map(sig);
  let cur = 0;
  for (let i = 1; i < n; i++) {
    const pu = (st[0][i] + st[1][i] + st[2][i] + st[3][i]) / 4;
    const lu = (sf[0][i] + sf[1][i] + sf[2][i] + sf[3][i]) / 4;
    const dn = pu * lu + (1 - pu) * (1 - lu);
    const post = dn ? pu * lu / dn : 0;
    if (post > 0.52) cur = 1; else if (post < 0.48) cur = 0;
    o[i] = cur;
  }
  return o;
}
