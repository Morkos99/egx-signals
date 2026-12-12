// #27 Zero Lag Trend Signals (MTF) [AlgoAlpha] - daily-timeframe trend only (the MTF table is display-only).
// zlema = ema(close + (close - close[lag]), 70), lag=34; volatility = highest(atr(70),210)*1.2;
// trend := 1 on crossover(close, zlema+vol), -1 on crossunder(close, zlema-vol). state = trend==1.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), L = Q.len ?? 70, M = Q.mult ?? 1.2;
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const lag = Math.floor((L - 1) / 2);
  const atr = new Array(n).fill(NaN);
  { let sum = 0, prev = NaN;
    for (let i = 1; i < n; i++) {
      const tr = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
      if (i <= L) { sum += tr; if (i === L) { prev = sum / L; atr[i] = prev; } }
      else { prev = (prev * (L - 1) + tr) / L; atr[i] = prev; }
    } }
  const adj = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) if (i >= lag) adj[i] = c[i] + (c[i] - c[i - lag]);
  // Pine ta.ema: na until L bars, SMA seed, then alpha smoothing
  const zlema = new Array(n).fill(NaN);
  { let seed = 0, cnt = 0, e = NaN; const k = 2 / (L + 1);
    for (let i = 0; i < n; i++) {
      if (isNaN(adj[i])) continue;
      if (isNaN(e)) { seed += adj[i]; cnt++; if (cnt === L) { e = seed / L; zlema[i] = e; } }
      else { e = adj[i] * k + e * (1 - k); zlema[i] = e; }
    } }
  const hh = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    if (isNaN(atr[i])) continue;
    let mx = -Infinity, ok = true;
    for (let k = Math.max(0, i - L * 3 + 1); k <= i; k++) { if (isNaN(atr[k])) { ok = false; break; } mx = Math.max(mx, atr[k]); }
    if (ok) hh[i] = mx;
  }
  let trend = 0;
  for (let i = 0; i < n; i++) {
    if (isNaN(zlema[i]) || isNaN(hh[i])) { o[i] = 0; continue; }
    const vol = hh[i] * M, ub = zlema[i] + vol, lb = zlema[i] - vol;
    if (i >= 1 && !isNaN(zlema[i - 1]) && !isNaN(hh[i - 1])) {
      const pub = zlema[i - 1] + hh[i - 1] * M, plb = zlema[i - 1] - hh[i - 1] * M;
      if (c[i - 1] <= pub && c[i] > ub) trend = 1;
      if (c[i - 1] >= plb && c[i] < lb) trend = -1;
    }
    o[i] = trend === 1 ? 1 : 0;
  }
  return o;
}
