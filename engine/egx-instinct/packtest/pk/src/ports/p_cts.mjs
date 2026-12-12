// #64 Complete Trading System V4 (64.txt, 799 lines) - ported state, LONG ONLY as the script says.
// Ported configuration = the script's own defaults:
//   tradingMode="Scalping" -> score rows 1..8 = 15M ST, 1H ST, Fast EMA, RSI, Stochastic,
//                             Williams %R, MFI, Volume  (lines 37-44)
//   entryStyle="Conservative" -> entryThreshold 35, needs dailyST==1 AND fourHourST==1 AND oneHourST==1
//   enableFilters=true: no choppy (ADX>=20), no extreme vol (ATR<=2x ATR SMA20), TF alignment >=2 of 3
//   exit: confidenceScore <= exitThreshold (-15), close based, no bracket (lines 571-573)
// Score weights (lines 434-512): 15M ST 5, 1H ST 6, Fast EMA 5, RSI 4, Stoch 4, Williams 4, MFI 4, Vol 3
//   => the Scalping row set tops out at exactly 35, so the Conservative entry needs all eight
//      bullish at once. That is the script's own arithmetic, not a port choice.
// APPROXIMATION (recorded): request.security multi-timeframe reads are rebuilt by resampling the
//   bar series into 4H / 1H / 15M buckets and using the LAST CLOSED bucket (lookahead_off
//   semantics). On a daily series every MTF bucket collapses to one bar per day, so 4H/1H/15M
//   reduce to a same-series SuperTrend with period 7 / mult 3, and dailyST is ST(10,3) on the series.
//   Other trading modes (Swing/Trend/Custom) and entry styles are not ported.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]), v = b.map(x => x[5]);
  const op = b.map(x => x[1]);
  const ts = b.map(x => { const t = x[0]; return typeof t === 'number' ? t : Date.parse(t); });
  const nanArr = () => new Array(n).fill(NaN);
  // NaN-tolerant: leading NaNs in the input do not poison the window (indicator-on-indicator chains)
  const sma = (s, L) => { const r = nanArr();
    const f = s.findIndex(x => !isNaN(x)); if (f < 0) return r;
    for (let i = f + L - 1; i < n; i++) { let sum = 0, ok = true;
      for (let j = i - L + 1; j <= i; j++) { const x = s[j]; if (isNaN(x)) { ok = false; break; } sum += x; }
      if (ok) r[i] = sum / L; } return r; };
  const ema = (s, L) => { const r = nanArr();
    const f = s.findIndex(x => !isNaN(x)); if (f < 0) return r;
    let prev = NaN, sum = 0, cnt = 0;
    for (let i = f; i < n; i++) { const x = s[i];
      if (isNaN(x)) { r[i] = prev; continue; }
      if (isNaN(prev)) { sum += x; cnt++; if (cnt === L) { prev = sum / L; r[i] = prev; } }
      else { prev = (x * 2 + prev * (L - 1)) / (L + 1); r[i] = prev; } } return r; };
  const rma = (s, L) => { const r = nanArr();
    const f = s.findIndex(x => !isNaN(x)); if (f < 0) return r;
    let prev = NaN, sum = 0, cnt = 0;
    for (let i = f; i < n; i++) { const x = s[i];
      if (isNaN(x)) { r[i] = prev; continue; }
      if (isNaN(prev)) { sum += x; cnt++; if (cnt === L) { prev = sum / L; r[i] = prev; } }
      else { prev = (prev * (L - 1) + x) / L; r[i] = prev; } } return r; };
  const tr = nanArr();
  for (let i = 1; i < n; i++) tr[i] = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
  const atr14 = rma(tr, 14), atrSMA = sma(atr14, 20);

  // SuperTrend(period, mult, tf) - the file's own formula on hl2 (lines 103-116)
  const stOnSeries = (O, H, L, C, period, mult) => {
    const m = C.length, out = new Int8Array(m);
    const trs = new Array(m).fill(NaN);
    for (let i = 1; i < m; i++) trs[i] = Math.max(H[i] - L[i], Math.abs(H[i] - C[i - 1]), Math.abs(L[i] - C[i - 1]));
    const a = new Array(m).fill(NaN); let prevA = NaN, sum = 0, cnt = 0;
    for (let i = 0; i < m; i++) { const x = trs[i];
      if (isNaN(x)) { a[i] = prevA; continue; }
      if (isNaN(prevA)) { sum += x; cnt++; if (cnt === period) { prevA = sum / period; a[i] = prevA; } }
      else { prevA = (prevA * (period - 1) + x) / period; a[i] = prevA; } }
    let upP = NaN, dnP = NaN, trend = 1;
    for (let i = 0; i < m; i++) {
      if (isNaN(a[i])) { out[i] = trend; continue; }
      const src = (H[i] + L[i]) / 2;
      let up = src - mult * a[i], dn = src + mult * a[i];
      const up1 = isNaN(upP) ? up : upP, dn1 = isNaN(dnP) ? dn : dnP;
      up = C[i - 1] > up1 ? Math.max(up, up1) : up;
      dn = C[i - 1] < dn1 ? Math.min(dn, dn1) : dn;
      trend = trend === -1 && C[i] > dn1 ? 1 : trend === 1 && C[i] < up1 ? -1 : trend;
      upP = up; dnP = dn; out[i] = trend; }
    return out; };

  const sameSeries = (period, mult) => stOnSeries(op, h, l, c, period, mult);
  const dailyST = sameSeries(Q.stDailyPeriod ?? 10, Q.stDailyMult ?? 3.0);
  const currentST = sameSeries(10, 3.0);

  // resampled MTF trend with lookahead_off: last CLOSED bucket
  const mtfTrend = (tfMin, period, mult) => {
    const ms = tfMin * 60000, out = new Int8Array(n).fill(1);
    const keys = [], bucket = new Map();
    for (let i = 0; i < n; i++) {
      const t = ts[i]; if (isNaN(t)) continue;
      const k = Math.floor(t / ms);
      let g = bucket.get(k);
      if (!g) { g = { k, o: op[i], h: h[i], l: l[i], c: c[i] }; bucket.set(k, g); keys.push(k); }
      else { g.h = Math.max(g.h, h[i]); g.l = Math.min(g.l, l[i]); g.c = c[i]; } }
    keys.sort((x, y) => x - y);
    const O = keys.map(k => bucket.get(k).o), H = keys.map(k => bucket.get(k).h),
          L = keys.map(k => bucket.get(k).l), C = keys.map(k => bucket.get(k).c);
    const t = stOnSeries(O, H, L, C, period, mult);
    const idx = new Map(keys.map((k, i) => [k, i]));
    for (let i = 0; i < n; i++) {
      const k = Math.floor(ts[i] / ms), j = idx.get(k);
      out[i] = (j === undefined || j === 0) ? t[0] : t[j - 1];   // last closed bucket
    }
    return out; };
  const fourHourST = mtfTrend(240, Q.st4HPeriod ?? 7, Q.st4HMult ?? 3.0);
  const oneHourST = mtfTrend(60, Q.st1HPeriod ?? 7, Q.st1HMult ?? 3.0);
  const fifteenMinST = mtfTrend(15, Q.st15MPeriod ?? 7, Q.st15MMult ?? 3.0);

  // oscillators (lines 135-166)
  const rsiLen = Q.rsiLength ?? 14;
  const chg = nanArr(); for (let i = 1; i < n; i++) chg[i] = c[i] - c[i - 1];
  const gain = chg.map(x => isNaN(x) ? NaN : Math.max(x, 0)), loss = chg.map(x => isNaN(x) ? NaN : Math.max(-x, 0));
  const ag = rma(gain, rsiLen), al = rma(loss, rsiLen);
  const rsiVal = ag.map((g, i) => (isNaN(g) || isNaN(al[i])) ? NaN : (al[i] === 0 ? 100 : 100 - 100 / (1 + g / al[i])));
  const ema12 = ema(c, 12), ema26 = ema(c, 26);
  const macdLine = c.map((_, i) => ema12[i] - ema26[i]);
  const signalLine = ema(macdLine, 9);
  const macdHist = macdLine.map((x, i) => x - signalLine[i]);
  const stochRaw = nanArr();
  for (let i = 0; i < n; i++) { let hi = -Infinity, lo = Infinity;
    for (let j = Math.max(0, i - 13); j <= i; j++) { hi = Math.max(hi, h[j]); lo = Math.min(lo, l[j]); }
    stochRaw[i] = hi === lo ? 50 : (c[i] - lo) / (hi - lo) * 100; }
  const stochK = sma(stochRaw, 3), stochD = sma(stochK, 3);
  const cciVal = nanArr();
  { const m = sma(c, 20); const dev = nanArr();
    for (let i = 0; i < n; i++) { if (isNaN(m[i])) continue;
      let s = 0; for (let j = Math.max(0, i - 19); j <= i; j++) s += Math.abs(c[j] - m[i]);
      dev[i] = s / 20; }
    for (let i = 0; i < n; i++) cciVal[i] = (isNaN(m[i]) || !dev[i]) ? NaN : (c[i] - m[i]) / (0.015 * dev[i]); }
  const mfiVal = nanArr();
  { const tp = c.map((x, i) => (h[i] + l[i] + c[i]) / 3); const pos = nanArr(), neg = nanArr();
    for (let i = 1; i < n; i++) { const f = tp[i] * v[i];
      pos[i] = tp[i] > tp[i - 1] ? f : 0; neg[i] = tp[i] < tp[i - 1] ? f : 0; }
    const sp = new Array(n).fill(0), sn = new Array(n).fill(0);
    for (let i = 0; i < n; i++) { let a = 0, bb = 0;
      for (let j = Math.max(0, i - 13); j <= i; j++) { a += pos[j] || 0; bb += neg[j] || 0; }
      sp[i] = a; sn[i] = bb; }
    for (let i = 0; i < n; i++) mfiVal[i] = (sp[i] + sn[i]) === 0 ? NaN : 100 - 100 / (1 + sp[i] / (sn[i] || 1e-9)); }
  const wrHigh = new Array(n).fill(NaN), wrLow = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) { let hi = -Infinity, lo = Infinity;
    for (let j = Math.max(0, i - 13); j <= i; j++) { hi = Math.max(hi, h[j]); lo = Math.min(lo, l[j]); }
    wrHigh[i] = hi; wrLow[i] = lo; }
  const williamsR = c.map((x, i) => (wrHigh[i] === wrLow[i]) ? -50 : -100 * (wrHigh[i] - x) / (wrHigh[i] - wrLow[i]));
  const ema20 = ema(c, Q.emaFast ?? 20), ema50 = ema(c, Q.emaMid ?? 50);
  const avgVol = sma(v, 20);
  const pdm = nanArr(), mdm = nanArr();
  for (let i = 1; i < n; i++) { const up = h[i] - h[i - 1], dn = l[i - 1] - l[i];
    pdm[i] = (up > dn && up > 0) ? up : 0; mdm[i] = (dn > up && dn > 0) ? dn : 0; }
  const sTR = rma(tr, 14), sP = rma(pdm, 14), sM = rma(mdm, 14);
  const diP = nanArr(), diM = nanArr(), dxA = nanArr();
  for (let i = 0; i < n; i++) { if (isNaN(sTR[i]) || !sTR[i]) continue;
    diP[i] = 100 * sP[i] / sTR[i]; diM[i] = 100 * sM[i] / sTR[i];
    const s = diP[i] + diM[i]; dxA[i] = s ? 100 * Math.abs(diP[i] - diM[i]) / s : 0; }
  const adxVal = rma(dxA, 14);

  const THRESH = Q.entryThreshold ?? 35, EXIT = Q.exitThreshold ?? -15;
  const CHOPPY = Q.choppyADX ?? 20, VOLM = Q.volMultiplier ?? 2.0, MINALIGN = Q.minTrendAlign ?? 2;

  let pos = 0;
  for (let i = 0; i < n; i++) {
    if (isNaN(rsiVal[i]) || isNaN(adxVal[i]) || isNaN(macdHist[i]) || isNaN(avgVol[i])) { o[i] = pos; continue; }
    const rsiBull = rsiVal[i] > 50 && rsiVal[i] < 70, rsiBear = rsiVal[i] < 50 && rsiVal[i] > 30;
    const macdBull = macdLine[i] > signalLine[i] && macdHist[i] > 0;
    const stochBull = stochK[i] > stochD[i] && stochK[i] < 80;
    const wrBull = williamsR[i] > -80 && williamsR[i] < -20;
    const mfiBull = mfiVal[i] > 20 && mfiVal[i] < 80 && mfiVal[i] > mfiVal[i - 1];
    const emaFastBull = c[i] > ema20[i];
    const volBull = v[i] > avgVol[i] * 1.5 && c[i] > op[i];
    let score = 0;
    score += fifteenMinST[i] === 1 ? 5 : -5;
    score += oneHourST[i] === 1 ? 6 : -6;
    score += emaFastBull ? 5 : -5;
    score += rsiBull ? 4 : rsiBear ? -4 : 0;
    score += stochBull ? 4 : (stochK[i] < stochD[i] && stochK[i] > 20) ? -4 : 0;
    score += wrBull ? 4 : (williamsR[i] < -20 && williamsR[i] > -80) ? -4 : 0;
    score += mfiBull ? 4 : (mfiVal[i] < 80 && mfiVal[i] > 20 && mfiVal[i] < mfiVal[i - 1]) ? -4 : 0;
    score += volBull ? 3 : (v[i] > avgVol[i] * 1.5 && c[i] < op[i]) ? -3 : 0;
    const isChoppy = adxVal[i] < CHOPPY;
    const extremeVol = atr14[i] > atrSMA[i] * VOLM;
    const bullTF = (dailyST[i] === 1 ? 1 : 0) + (fourHourST[i] === 1 ? 1 : 0) + (oneHourST[i] === 1 ? 1 : 0);
    const bearTF = (dailyST[i] === -1 ? 1 : 0) + (fourHourST[i] === -1 ? 1 : 0) + (oneHourST[i] === -1 ? 1 : 0);
    const marketOK = !isChoppy && !extremeVol && (bullTF >= MINALIGN || bearTF >= MINALIGN);
    const baseLong = score >= THRESH && dailyST[i] === 1;
    const conservativeLong = baseLong && fourHourST[i] === 1 && oneHourST[i] === 1;
    const buyEntry = conservativeLong && marketOK && score < 40;
    const exitLong = score <= EXIT;
    if (pos === 0 && buyEntry) pos = 1;
    else if (pos === 1 && exitLong) pos = 0;
    o[i] = pos;
  }
  return o;
}
