// #17 Donchian channels (20) - APPROXIMATION: indicator has no signals; state = breakout system:
// long when close > prior 20-bar high, flat when close < prior 20-bar low.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), L = Q.length ?? 20;
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  let cur = 0;
  for (let i = 1; i < n; i++) {
    let hh = -1 / 0, ll = 1 / 0;
    for (let k = Math.max(0, i - L); k < i; k++) { hh = Math.max(hh, h[k]); ll = Math.min(ll, l[k]); }
    if (c[i] > hh) cur = 1; else if (c[i] < ll) cur = 0;
    o[i] = cur;
  }
  return o;
}
