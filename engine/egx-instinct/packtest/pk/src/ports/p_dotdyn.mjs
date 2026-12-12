// #70 Dot Dynamics - APPROXIMATION: 6 dots (Ichimoku T/K/cloud1/cloud2 + ZLEMA99 + ZLEMA200);
// state = long when >=4 of 6 bullish, flat when <=2.
export function state(b) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]), op = b.map(x => x[1]);
  const don = L => { const r = new Float64Array(n); for (let i = 0; i < n; i++) { let hh = -1 / 0, ll = 1 / 0; for (let k = Math.max(0, i - L + 1); k <= i; k++) { hh = Math.max(hh, h[k]); ll = Math.min(ll, l[k]); } r[i] = (hh + ll) / 2; } return r; };
  const t = don(9), k = don(26), l2 = don(52);
  const l1 = t.map((x, i) => (x + k[i]) / 2);
  const zlema = L => { const a = 2 / (L + 1), e1 = new Float64Array(n); e1[0] = c[0]; for (let i = 1; i < n; i++) e1[i] = e1[i - 1] + a * (c[i] - e1[i - 1]); const e2 = new Float64Array(n); e2[0] = e1[0]; for (let i = 1; i < n; i++) e2[i] = e2[i - 1] + a * (e1[i] - e2[i - 1]); return e1.map((x, i) => x + (x - e2[i])); };
  const z1 = zlema(99), z2 = zlema(200);
  const D = 25;
  let cur = 0;
  for (let i = 1; i < n; i++) {
    let bull = 0;
    if (c[i] > t[i]) bull++;
    if (c[i] > k[i]) bull++;
    if (i >= D && c[i] >= l1[i - D]) bull++;
    if (i >= D && op[i] >= l2[i - D]) bull++;
    if (c[i] > z1[i]) bull++;
    if (c[i] > z2[i]) bull++;
    if (bull >= 4) cur = 1; else if (bull <= 2) cur = 0;
    o[i] = cur;
  }
  return o;
}
