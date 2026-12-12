// apex: "Apex Trend & Liquidity Master v2.1" (pine_sources, 346 lines), ported 6 Dec 2026 (item 81 signal set).
// Defaults: Trend Algorithm HMA, Trend Length 55, Volatility Multiplier 1.5, source close,
// Volume Filter ON (20-bar volume MA), RSI Filter OFF.
// The script's own signals (line 266/267):
//   sig_buy  = trend turns 1  and (volume > sma(volume,20)) and rsi_ok
//   sig_sell = trend turns -1 and (volume > sma(volume,20)) and rsi_ok
// trend = 1 when close > upper, -1 when close < lower, else holds, with upper/lower = HMA(close,55) +/- 1.5*ATR(55).
// State: 1 on sig_buy, 0 on sig_sell, else hold.
function wma(src, len, n) {
  const out = new Float64Array(n).fill(NaN);
  let sum = 0, wsum = 0;
  for (let i = 0; i < n; i++) {
    const v = src[i];
    sum += v; wsum += v * (i + 1);
    if (i >= len) { const old = src[i - len]; sum -= old; wsum -= old * (i - len + 1); }
    // weights shift every bar: recompute weighted sum correctly
    if (i >= len - 1) {
      let w = 0, d = 0;
      for (let k = 0; k < len; k++) { const x = src[i - k]; w += x * (len - k); d += x; }
      out[i] = w / (len * (len + 1) / 2);
    }
  }
  return out;
}
function hma(src, len, n) {
  const half = Math.max(1, Math.floor(len / 2)), sq = Math.max(1, Math.round(Math.sqrt(len)));
  const wh = wma(src, half, n), wf = wma(src, len, n);
  const raw = new Float64Array(n);
  for (let i = 0; i < n; i++) raw[i] = 2 * wh[i] - wf[i];
  return wma(raw, sq, n);
}
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const lenMain = Q.len ?? 55, mult = Q.mult ?? 1.5, volLen = Q.volLen ?? 20;
  const close = new Float64Array(n), vol = new Float64Array(n);
  for (let i = 0; i < n; i++) { close[i] = b[i][4]; vol[i] = b[i][5] ?? 0; }
  const base = hma(close, lenMain, n);
  // atr(lenMain), rma sma-seeded
  const atr = new Float64Array(n).fill(NaN);
  { let prevC = null, acc = 0; const L = lenMain;
    for (let i = 0; i < n; i++) {
      const hi = b[i][2], lo = b[i][3], c = b[i][4];
      const tr = prevC == null ? hi - lo : Math.max(hi - lo, Math.abs(hi - prevC), Math.abs(lo - prevC));
      if (i < L) { acc += tr; if (i === L - 1) atr[i] = acc / L; } else atr[i] = (atr[i - 1] * (L - 1) + tr) / L;
      prevC = c; } }
  // sma(volume, volLen)
  const vma = new Float64Array(n).fill(NaN);
  { let s = 0;
    for (let i = 0; i < n; i++) { s += vol[i]; if (i >= volLen) s -= vol[i - volLen]; if (i >= volLen - 1) vma[i] = s / volLen; } }
  let pos = 0, trend = 0, prevTrend = 0;
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(base[i]) || !Number.isFinite(atr[i])) { o[i] = 0; prevTrend = trend; continue; }
    const up = base[i] + atr[i] * mult, lo2 = base[i] - atr[i] * mult, c = close[i];
    prevTrend = trend;
    if (c > up) trend = 1; else if (c < lo2) trend = -1;
    const hasVol = vol[i] > 0;
    const highVol = hasVol ? (Number.isFinite(vma[i]) ? vol[i] > vma[i] : true) : true;
    if (trend === 1 && prevTrend !== 1 && highVol) pos = 1;
    else if (trend === -1 && prevTrend !== -1 && highVol) pos = 0;
    o[i] = pos;
  }
  return o;
}
