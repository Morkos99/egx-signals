// #14 Adaptive S/R Zones [BigBeluga] - daily approximation: pivot(5) highs/lows as levels (expire after 300 bars).
// long when close crosses above the nearest unbroken pivot high (cross up through the level);
// flat when close crosses below the nearest unbroken pivot low. Break needs a cross, not just being above.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), P = Q.len ?? 5, TTL = Q.ttl ?? 300;
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const tr = new Float64Array(n); tr[0] = h[0] - l[0];
  for (let i = 1; i < n; i++) tr[i] = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
  const atr = new Float64Array(n); { let s = 0; for (let i = 0; i < n; i++) { s += tr[i]; atr[i] = i < 13 ? s / (i + 1) : (atr[i - 1] * 13 + tr[i]) / 14; } }
  const res = [], sup = [];
  let st = 0;
  for (let i = P; i < n; i++) {
    const j = i - P;
    let isH = true, isL = true;
    for (let k = Math.max(0, j - P); k <= Math.min(i, j + P); k++) { if (h[k] > h[j]) isH = false; if (l[k] < l[j]) isL = false; }
    if (isH) res.push([h[j], i, 0]);
    if (isL) sup.push([l[j], i, 0]);
    while (res.length && i - res[0][1] > TTL) res.shift();
    while (sup.length && i - sup[0][1] > TTL) sup.shift();
    const a = atr[i] || 1e-9, c1 = c[i - 1];
    for (const r of res) if (!r[2] && c1 <= r[0] && c[i] > r[0] + 0.1 * a) { r[2] = 1; if (st === 0) st = 1; }
    for (const s of sup) if (!s[2] && c1 >= s[0] && c[i] < s[0] - 0.1 * a) { s[2] = 1; if (st === 1) st = 0; }
    o[i] = st;
  }
  return o;
}
