// #58 Relative Trend Index (Zeiierman) len100 sens95 sig20 - APPROXIMATION: no strategy in source;
// state = long when RTI crosses above 50, flat when it crosses below 50 (its own mid-line alerts).
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), N = Q.trend_data_count ?? 100, UI = 94, LI = 4;
  const c = b.map(x => x[4]);
  const sd = new Float64Array(n);
  for (let i = 1; i < n; i++) { const m = (c[i] + c[i - 1]) / 2; sd[i] = Math.sqrt(((c[i] - m) ** 2 + (c[i - 1] - m) ** 2) / 2); }
  const rti = new Float64Array(n).fill(50);
  const ua = new Float64Array(N), la = new Float64Array(N);
  for (let i = 0; i < n; i++) {
    if (i < N - 1) continue;
    for (let k = 0; k < N; k++) { const j = i - k; ua[k] = c[j] + sd[j]; la[k] = c[j] - sd[j]; }
    const us = Float64Array.from(ua).sort(), ls = Float64Array.from(la).sort();
    const up = us[UI], lo = ls[LI];
    rti[i] = up === lo ? 50 : (c[i] - lo) / (up - lo) * 100;
  }
  let cur = 0;
  for (let i = 1; i < n; i++) {
    if (rti[i - 1] <= 50 && rti[i] > 50) cur = 1;
    else if (rti[i - 1] >= 50 && rti[i] < 50) cur = 0;
    o[i] = cur;
  }
  return o;
}
