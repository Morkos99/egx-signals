// #15 FVG Volume Profile [ChartPrime] - DAILY APPROXIMATION (no lower-TF volume available):
// gap filter 0.5 stdev(200); state follows the newest unmitigated FVG: bullish gap (low > high[2] with
// rising middle bar) -> long until mitigated (close < high of 2 bars before gap); bearish -> flat.
export function state(b) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  let cur = 0, mit = NaN; // mitigation level of the active gap
  const d1 = new Float64Array(n), d2 = new Float64Array(n);
  for (let i = 2; i < n; i++) { d1[i] = l[i] - h[i - 2]; d2[i] = l[i - 2] - h[i]; }
  const sd = (x, i, L) => { const k0 = Math.max(2, i - L + 1), cnt = i - k0 + 1; let m = 0; for (let k = k0; k <= i; k++) m += x[k]; m /= cnt; let s = 0; for (let k = k0; k <= i; k++) s += (x[k] - m) ** 2; return Math.sqrt(s / cnt); };
  for (let i = 2; i < n; i++) {
    const bullGap = l[i] > h[i - 2] && h[i - 1] > h[i - 2] && d1[i] / (sd(d1, i, 200) || 1) > 0.5;
    const bearGap = h[i] < l[i - 2] && l[i - 1] < l[i - 2] && d2[i] / (sd(d2, i, 200) || 1) > 0.5;
    // mitigation check first (against the active gap)
    if (cur === 1 && c[i] < mit) cur = 0;
    if (bullGap) { cur = 1; mit = h[i - 2]; }
    else if (bearGap) { cur = 0; mit = l[i - 2]; }
    o[i] = cur;
  }
  return o;
}
