// #39 Adaptive Trend Flow [QuantAlgo] 10/14/2.0: trend flips on close vs stdev bands around ema basis.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const tp = c.map((x, i) => (h[i] + l[i] + x) / 3);
  const L = Q.length ?? 10, SL = 14, S = 2.0;
  const ema = (src, LL) => { const a = 2 / (LL + 1), r = new Float64Array(n); r[0] = src[0]; for (let i = 1; i < n; i++) r[i] = r[i - 1] + a * (src[i] - r[i - 1]); return r; };
  const fe = ema(tp, L), se = ema(tp, L * 2);
  const basis = fe.map((x, i) => (x + se[i]) / 2);
  const sd = new Float64Array(n);
  for (let i = 0; i < n; i++) { let m = 0, k0 = Math.max(0, i - L + 1), cnt = i - k0 + 1; for (let k = k0; k <= i; k++) m += tp[k]; m /= cnt; let s2 = 0; for (let k = k0; k <= i; k++) s2 += (tp[k] - m) ** 2; sd[i] = Math.sqrt(s2 / cnt); }
  const sv = ema(sd, SL);
  let trend = 0, prev = NaN;
  for (let i = 0; i < n; i++) {
    const up = basis[i] + sv[i] * S, lo = basis[i] - sv[i] * S;
    if (isNaN(prev)) { trend = c[i] > basis[i] ? 1 : -1; prev = trend === 1 ? lo : up; }
    else if (trend === 1) { if (c[i] < lo) { trend = -1; prev = up; } else prev = lo; }
    else { if (c[i] > up) { trend = 1; prev = lo; } else prev = up; }
    o[i] = trend === 1 ? 1 : 0;
  }
  return o;
}
