// #63a SuperTrend AI clustering (LuxAlgo) - port of the perf_ama regime.
// 9 supertrends (factor 1.0..5.0 step 0.5), k-means(3) on their performance -> best cluster -> average factor
// -> target supertrend -> adaptive MA. state = close > perf_ama.
// NOTE: the original clusters over the LAST maxData bars on every historical bar (it reads last_bar_index),
// which is look-ahead. Here the clustering runs on the current bar's 9 supertrend performances, so no future data.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const L = Q.atrLen ?? 10, MIN = Q.minMult ?? 1, MAX = Q.maxMult ?? 5, STEP = Q.step ?? 0.5;
  const PA = Q.perfAlpha ?? 10, ITER = Q.maxIter ?? 100;
  const h = b.map(x => x[2]), l = b.map(x => x[3]), c = b.map(x => x[4]);
  const atr = new Array(n).fill(NaN);
  { let sum = 0, prev = NaN;
    for (let i = 1; i < n; i++) {
      const tr = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
      if (i <= L) { sum += tr; if (i === L) { prev = sum / L; atr[i] = prev; } }
      else { prev = (prev * (L - 1) + tr) / L; atr[i] = prev; }
    } }
  const factors = [];
  for (let f = MIN; f <= MAX + 1e-9; f += STEP) factors.push(Math.round(f * 100) / 100);
  const st = factors.map(f => ({ upper: NaN, lower: NaN, out: NaN, perf: 0, trend: 0, factor: f }));
  const kA = 2 / (PA + 1), dk = 2 / (PA + 1);
  let perfAma = NaN, denPrev = NaN, tU = NaN, tL = NaN, tOs = 0;
  for (let i = 0; i < n; i++) {
    if (isNaN(atr[i])) { o[i] = 0; continue; }
    const hl2 = (h[i] + l[i]) / 2, c1 = c[i - 1];
    for (const s of st) {
      if (isNaN(s.upper)) { s.upper = hl2; s.lower = hl2; s.out = hl2; }
      const up = hl2 + atr[i] * s.factor, dn = hl2 - atr[i] * s.factor;
      s.trend = c[i] > s.upper ? 1 : c[i] < s.lower ? 0 : s.trend;
      s.upper = c1 < s.upper ? Math.min(up, s.upper) : up;
      s.lower = c1 > s.lower ? Math.max(dn, s.lower) : dn;
      const diff = Math.sign(c1 - s.out) || 0;
      s.perf += kA * ((c[i] - c1) * diff - s.perf);
      s.out = s.trend === 1 ? s.lower : s.upper;
    }
    const vals = st.map(s => s.perf);
    const sorted = [...vals].sort((x, y) => x - y);
    const pct = (p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))];
    let cen = [pct(0.25), pct(0.5), pct(0.75)];
    let cl = [[], [], []];
    for (let it = 0; it < ITER; it++) {
      cl = [[], [], []];
      for (let idx = 0; idx < vals.length; idx++) {
        let best = 0, bd = Infinity;
        for (let k = 0; k < 3; k++) { const d = Math.abs(vals[idx] - cen[k]); if (d < bd) { bd = d; best = k; } }
        cl[best].push(idx);
      }
      const nxt = cl.map((grp, k) => grp.length ? grp.reduce((a, idx) => a + vals[idx], 0) / grp.length : cen[k]);
      if (nxt[0] === cen[0] && nxt[1] === cen[1] && nxt[2] === cen[2]) break;
      cen = nxt;
    }
    const grp = cl[2];
    const d0 = Math.abs(c[i] - c1);
    denPrev = isNaN(denPrev) ? d0 : d0 * dk + denPrev * (1 - dk);
    if (!grp.length || denPrev <= 0) { o[i] = (!isNaN(perfAma) && c[i] > perfAma) ? 1 : 0; continue; }
    const targetFactor = grp.reduce((a, idx) => a + st[idx].factor, 0) / grp.length;
    const avgPerf = grp.reduce((a, idx) => a + vals[idx], 0) / grp.length;
    const perfIdx = Math.max(avgPerf, 0) / denPrev;
    const up2 = hl2 + atr[i] * targetFactor, dn2 = hl2 - atr[i] * targetFactor;
    if (isNaN(tU)) { tU = hl2; tL = hl2; }
    tU = c1 < tU ? Math.min(up2, tU) : up2;
    tL = c1 > tL ? Math.max(dn2, tL) : dn2;
    tOs = c[i] > tU ? 1 : c[i] < tL ? 0 : tOs;
    const ts = tOs ? tL : tU;
    perfAma = isNaN(perfAma) ? ts : perfAma + perfIdx * (ts - perfAma);
    o[i] = c[i] > perfAma ? 1 : 0;
  }
  return o;
}
