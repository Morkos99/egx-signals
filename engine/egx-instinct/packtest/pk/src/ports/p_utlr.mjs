// #25 UT Bot + LinReg Candles + zones - core UT Bot buy trail (sens 2, ATR period 1). Long above trail.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const tr = new Float64Array(n); tr[0] = h[0] - l[0];
  for (let i = 1; i < n; i++) tr[i] = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
  let trail = c[0], st = 0;
  for (let i = 1; i < n; i++) {
    const nLoss = (Q.sens ?? 2) * tr[i]; // ATR period 1
    const p = trail;
    if (c[i] > p && c[i - 1] > p) trail = Math.max(p, c[i] - nLoss);
    else if (c[i] < p && c[i - 1] < p) trail = Math.min(p, c[i] + nLoss);
    else trail = c[i] > p ? c[i] - nLoss : c[i] + nLoss;
    st = c[i] > trail ? 1 : 0;
    o[i] = st;
  }
  return o;
}
