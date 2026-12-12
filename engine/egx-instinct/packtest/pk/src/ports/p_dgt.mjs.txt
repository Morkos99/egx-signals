// #4 Technical Analyst by DGT (dgtrd) - composite score of 8 of 9 components.
// Item 67 (the owner, 6 Dec 2026): dgt = composite score, Fear & Greed DROPPED (8 of 9), long while score > 0.
// APPROXIMATION - explicit: the source table scores 9 components (/13); here the F&G row is removed (max 12).
// Scoring block: 4.txt lines 1295-1304. Bias rules: MA 898, DMI 920, ICHI 984, ST 1004, RSI 1085, STOCH 1105, MACD 1124, BBP 1160.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const h = b.map(x => x[2]), l = b.map(x => x[3]), c = b.map(x => x[4]);
  // NaN-tolerant RMA (fixed 6 Dec 13:32): the earlier version never seeded when the input's first
  // valid value sat at index >= L, which left chained series (adx = rma(dx)) NaN for the whole run.
  const rma = (a, L) => { const r = new Array(a.length).fill(NaN); let s = 0, prev = NaN, cnt = 0;
    for (let i = 0; i < a.length; i++) {
      const x = a[i];
      if (isNaN(x)) { r[i] = prev; continue; }
      if (isNaN(prev)) { s += x; cnt++; if (cnt === L) { prev = s / L; r[i] = prev; } }
      else { prev = (prev * (L - 1) + x) / L; r[i] = prev; }
    } return r; };
  const sma = (a, L) => { const r = new Array(a.length).fill(NaN);
    for (let i = 0; i < a.length; i++) {
      if (i < L - 1) continue;
      let s = 0, ok = true;
      for (let j = i - L + 1; j <= i; j++) { if (isNaN(a[j])) { ok = false; break; } s += a[j]; }
      if (ok) r[i] = s / L;
    } return r; };
  const ema = (a, L) => { const r = new Array(a.length).fill(NaN); const k = 2 / (L + 1); let prev = NaN, s = 0, cnt = 0;
    for (let i = 0; i < a.length; i++) {
      if (isNaN(a[i])) continue;
      if (isNaN(prev)) { s += a[i]; cnt++; if (cnt === L) { prev = s / L; r[i] = prev; } }
      else { prev = a[i] * k + prev * (1 - k); r[i] = prev; }
    } return r; };
  const hh = (a, L) => { const r = new Array(a.length).fill(NaN);
    for (let i = 0; i < a.length; i++) { if (i < L - 1) continue; let m = -Infinity; for (let j = i - L + 1; j <= i; j++) m = Math.max(m, a[j]); r[i] = m; } return r; };
  const ll = (a, L) => { const r = new Array(a.length).fill(NaN);
    for (let i = 0; i < a.length; i++) { if (i < L - 1) continue; let m = Infinity; for (let j = i - L + 1; j <= i; j++) m = Math.min(m, a[j]); r[i] = m; } return r; };
  const tr = new Array(n).fill(NaN);
  for (let i = 1; i < n; i++) tr[i] = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));

  // ── MA: SMA 20 / 200
  const maF = sma(c, Q.fast ?? 20), maS = sma(c, Q.slow ?? 200);

  // ── DMI(14) + ADX(14)
  const DL = Q.diLen ?? 14, AL = Q.adxLen ?? 14, STRONG = Q.strongTrend ?? 25, WEAK = Q.weakTrend ?? 17;
  const pdm = new Array(n).fill(NaN), ndm = new Array(n).fill(NaN);
  for (let i = 1; i < n; i++) {
    const up = h[i] - h[i - 1], dn = l[i - 1] - l[i];
    pdm[i] = up > dn && up > 0 ? up : 0;
    ndm[i] = dn > up && dn > 0 ? dn : 0;
  }
  const trur = rma(tr, DL), pdi = rma(pdm, DL), ndi = rma(ndm, DL);
  const dip = new Array(n).fill(NaN), dim = new Array(n).fill(NaN), dx = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    if (isNaN(trur[i]) || trur[i] === 0) continue;
    dip[i] = 100 * pdi[i] / trur[i]; dim[i] = 100 * ndi[i] / trur[i];
    const s = dip[i] + dim[i]; if (s > 0) dx[i] = 100 * Math.abs(dip[i] - dim[i]) / s;
  }
  const adx = rma(dx, AL);

  // ── Ichimoku 9/26/52, displacement 26 (cloud at bar i = span[i-25])
  const tenkan = new Array(n).fill(NaN), kijun = new Array(n).fill(NaN);
  { const a = hh(h, 9), b2 = ll(l, 9); for (let i = 0; i < n; i++) if (!isNaN(a[i])) tenkan[i] = (a[i] + b2[i]) / 2; }
  { const a = hh(h, 26), b2 = ll(l, 26); for (let i = 0; i < n; i++) if (!isNaN(a[i])) kijun[i] = (a[i] + b2[i]) / 2; }
  const spanA = new Array(n).fill(NaN), spanB = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) if (!isNaN(tenkan[i]) && !isNaN(kijun[i])) spanA[i] = (tenkan[i] + kijun[i]) / 2;
  { const a = hh(h, 52), b2 = ll(l, 52); for (let i = 0; i < n; i++) if (!isNaN(a[i])) spanB[i] = (a[i] + b2[i]) / 2; }
  const DISP = Q.disp ?? 26;

  // ── Dual SuperTrend: ST1 mult 2 ATR 14, ST2 mult 3 ATR 14
  const stCalc = (mult, len) => {
    const atr = rma(tr, len), out = new Array(n).fill(NaN); let up = NaN, dn = NaN, trend = 1;
    for (let i = 1; i < n; i++) {
      if (isNaN(atr[i])) continue;
      const mid = (h[i] + l[i]) / 2, u = mid + mult * atr[i], d = mid - mult * atr[i];
      if (isNaN(up)) { up = u; dn = d; }
      trend = c[i] > up ? 1 : c[i] < dn ? -1 : trend;
      up = c[i - 1] < up ? Math.min(u, up) : u;
      dn = c[i - 1] > dn ? Math.max(d, dn) : d;
      out[i] = trend === 1 ? dn : up;
    } return out; };
  const st1 = stCalc(Q.stMult1 ?? 2, Q.stLen1 ?? 14), st2 = stCalc(Q.stMult2 ?? 3, Q.stLen2 ?? 14);

  // ── RSI 14
  const RL = Q.rsiLen ?? 14, OB = Q.rsiOB ?? 70, OS = Q.rsiOS ?? 30;
  const gain = new Array(n).fill(NaN), loss = new Array(n).fill(NaN);
  for (let i = 1; i < n; i++) { const d = c[i] - c[i - 1]; gain[i] = d > 0 ? d : 0; loss[i] = d < 0 ? -d : 0; }
  const ag = rma(gain, RL), al = rma(loss, RL), rsi = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) { if (isNaN(ag[i])) continue; rsi[i] = al[i] === 0 ? 100 : 100 - 100 / (1 + ag[i] / al[i]); }

  // ── Stochastic 14 / smooth K 3 / D 3
  const KL = Q.stochK ?? 14, KS = Q.stochSmooth ?? 3, DL2 = Q.stochD ?? 3, SOB = Q.stochOB ?? 80, SOS = Q.stochOS ?? 20;
  const rawK = new Array(n).fill(NaN);
  { const a = hh(h, KL), b2 = ll(l, KL);
    for (let i = 0; i < n; i++) if (!isNaN(a[i])) { const rng = a[i] - b2[i]; rawK[i] = rng === 0 ? 50 : 100 * (c[i] - b2[i]) / rng; } }
  const kS = sma(rawK, KS), dS = sma(kS, DL2);

  // ── MACD 12 / 26 / 9
  const mF = ema(c, Q.macdFast ?? 12), mS = ema(c, Q.macdSlow ?? 26);
  const macd = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) if (!isNaN(mF[i]) && !isNaN(mS[i])) macd[i] = mF[i] - mS[i];
  const sig = ema(macd, Q.macdSig ?? 9);

  // ── BBP: ema13, bull = high - ema13, bear = low - ema13, bbp = bull + bear
  const e13 = ema(c, Q.bbpLen ?? 13);

  for (let i = 0; i < n; i++) {
    if (isNaN(maS[i]) || isNaN(adx[i]) || isNaN(dip[i]) || isNaN(spanA[i - (DISP - 1)]) || isNaN(spanB[i - (DISP - 1)]) ||
        isNaN(st1[i]) || isNaN(st2[i]) || isNaN(rsi[i]) || isNaN(kS[i]) || isNaN(dS[i]) || isNaN(macd[i]) || isNaN(sig[i]) || isNaN(e13[i])) { o[i] = 0; continue; }
    let score = 0;
    // MA
    if (c[i] > maS[i]) score += c[i] > maF[i] ? 2 : 1;
    else if (c[i] < maS[i]) score += c[i] < maF[i] ? -2 : -1;
    // DMI
    if (adx[i] >= STRONG) score += dip[i] >= dim[i] ? 2 : -2;
    else if (adx[i] > WEAK) score += dip[i] < dim[i] ? -1 : 1;
    // Ichimoku
    const cloudA = spanA[i - (DISP - 1)], cloudB = spanB[i - (DISP - 1)];
    if (c[i] > cloudA && c[i] > cloudB) score += tenkan[i] >= kijun[i] ? 2 : 1;
    else if (c[i] < cloudA && c[i] < cloudB) score += tenkan[i] >= kijun[i] ? -1 : -2;
    // Dual SuperTrend
    if (c[i] > st1[i] && c[i] > st2[i]) score += 1;
    else if (c[i] < st1[i] && c[i] < st2[i]) score -= 1;
    // RSI (substring rule -> sign)
    if (rsi[i] >= 50) { if (rsi[i] > 60) score += 1; }
    else { if (rsi[i] < 40) score -= 1; }
    // Stochastic
    if (kS[i] > SOB) score += kS[i] > dS[i] ? 1 : -1;
    else if (kS[i] < SOS) score += kS[i] > dS[i] ? 1 : -1;
    else score += kS[i] > dS[i] ? 1 : -1;
    // MACD
    if (macd[i] > sig[i]) score += macd[i] > 0 ? 2 : 1;
    else score += macd[i] > 0 ? -1 : -2;
    // BBP
    const bull = h[i] - e13[i], bear = l[i] - e13[i], bbp = bull + bear;
    if (bbp > 0 && c[i] > e13[i]) score += 1;
    else if (bbp <= 0 && c[i] <= e13[i]) score -= 1;
    o[i] = score > 0 ? 1 : 0;
  }
  return o;
}
