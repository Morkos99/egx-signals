// #60 [SHK] Schaff Trend Cycle (12/26/50, factor 0.5). Long on green alert (STC turns up below 25),
// flat on red alert (turns down above 75). Long-only port of the two alert conditions.
export function state(b) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]);
  const ema = (src, L) => { const a = 2 / (L + 1), r = new Float64Array(n); r[0] = src[0]; for (let i = 1; i < n; i++) r[i] = r[i - 1] + a * (src[i] - r[i - 1]); return r; };
  const macd = ema(c, 12).map((x, i) => x - ema(c, 26)[i]);
  const E = 12, F = 0.5;
  const stoch = (x) => { const r = new Float64Array(n); let prev = 0; for (let i = 0; i < n; i++) { let lo = 1 / 0, hi = -1 / 0; for (let k = Math.max(0, i - E + 1); k <= i; k++) { lo = Math.min(lo, x[k]); hi = Math.max(hi, x[k]); } const rng = hi - lo; prev = rng > 0 ? (x[i] - lo) / rng * 100 : prev; r[i] = prev; } return r; };
  const smooth = (x) => { const r = new Float64Array(n); let prev = NaN; for (let i = 0; i < n; i++) { prev = isNaN(prev) ? x[i] : prev + F * (x[i] - prev); r[i] = prev; } return r; };
  const d1 = smooth(stoch(macd));
  const stc = smooth(stoch(d1));
  let cur = 0;
  for (let i = 3; i < n; i++) {
    if (stc[i - 3] >= stc[i - 2] && stc[i - 2] < stc[i - 1] && stc[i] < 25) cur = 1;
    if (stc[i - 3] <= stc[i - 2] && stc[i - 2] > stc[i - 1] && stc[i] > 75) cur = 0;
    o[i] = cur;
  }
  return o;
}
