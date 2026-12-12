// #12 FRAMA Channel Strategy [BigBeluga] - port of the breakout signals (backtest/SL blocks are strategy-only).
// FRAMA(26) on hl2 with alpha from the fractal dimension, sma(5) smoothed; bands +-1.5*sma(range,200).
// long on hlc3 crossing above the upper band, flat on crossing below the lower band.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), N = Q.len ?? 26, D = Q.distance ?? 1.5;
  const h = b.map(x => x[2]), l = b.map(x => x[3]), c = b.map(x => x[4]);
  const hl2 = b.map(x => (x[2] + x[3]) / 2), hlc3 = b.map(x => (x[2] + x[3] + x[4]) / 3);
  const vol = new Array(n).fill(NaN);
  { let s = 0; for (let i = 0; i < n; i++) { s += h[i] - l[i]; if (i >= 200) s -= h[i - 200] - l[i - 200]; if (i >= 199) vol[i] = s / 200; } }
  const half = N / 2;
  let filt = NaN;
  const inputs = [];
  const hhll = (from, to) => { let mx = -Infinity, mn = Infinity; for (let k = from; k <= to; k++) { mx = Math.max(mx, h[k]); mn = Math.min(mn, l[k]); } return [mx, mn]; };
  let cur = 0;
  for (let i = 0; i < n; i++) {
    if (i >= N - 1) {
      const [h3, l3] = hhll(i - N + 1, i);
      const N3 = (h3 - l3) / N;
      const [h1, l1] = hhll(i - half, i);
      const N1 = (h1 - l1) / half;
      const [h2, l2] = hhll(i - N + 1, i - half);
      const N2 = (h2 - l2) / half;
      let dimen = 1;
      if (N1 > 0 && N2 > 0 && N3 > 0) dimen = (Math.log(N1 + N2) - Math.log(N3)) / Math.log(2);
      const alpha = Math.max(Math.min(Math.exp(-4.6 * (dimen - 1)), 1), 0.01);
      const raw = isNaN(filt) ? hl2[i] : alpha * hl2[i] + (1 - alpha) * filt;
      inputs.push(i < N + 1 ? hl2[i] : raw);
      const from = Math.max(0, inputs.length - 5);
      const sl = inputs.slice(from);
      filt = sl.reduce((a, x) => a + x, 0) / sl.length;
    }
    if (!isNaN(filt) && !isNaN(vol[i]) && i >= 1) {
      const f1 = filt + vol[i] * D, f2 = filt - vol[i] * D;
      const pv = !isNaN(vol[i - 1]) ? null : null;
      if (hlc3[i - 1] <= f1 && hlc3[i] > f1) cur = 1;
      if (hlc3[i - 1] >= f2 && hlc3[i] < f2) cur = 0;
    }
    o[i] = cur;
  }
  return o;
}
