// #22 Delta Reaction Zones [BOSWaves] - daily approximation: cumulative delta (sign(close chg)*volume,
// EMA3 smoothed), pivots(12) on CD; zone anchor = close at the pivot bar. Long when close breaks above the
// latest CD pivot-high anchor (resistance broken); flat when close breaks below the latest CD pivot-low
// anchor (support broken).
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), v = b.map(x => x[5] || 0);
  const cd = new Float64Array(n);
  for (let i = 0; i < n; i++) { const d = i === 0 ? 0 : (c[i] > c[i - 1] ? v[i] : c[i] < c[i - 1] ? -v[i] : 0); cd[i] = (i ? cd[i - 1] : 0) + d; }
  const a = 2 / (3 + 1), scd = new Float64Array(n); scd[0] = cd[0];
  for (let i = 1; i < n; i++) scd[i] = scd[i - 1] + a * (cd[i] - scd[i - 1]);
  const P = Q.pivot_length ?? 12;
  let res = NaN, sup = NaN, st = 0;
  for (let i = P; i < n; i++) {
    const j = i - P;
    let isH = true, isL = true;
    for (let k = Math.max(0, j - P); k <= Math.min(i, j + P); k++) { if (scd[k] > scd[j]) isH = false; if (scd[k] < scd[j]) isL = false; }
    if (isH) res = c[j];
    if (isL) sup = c[j];
    if (st === 0 && !isNaN(res) && c[i] > res) st = 1;
    else if (st === 1 && !isNaN(sup) && c[i] < sup) st = 0;
    o[i] = st;
  }
  return o;
}
