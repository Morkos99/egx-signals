// #63b AMTS Pro - Advanced Multi-Mode Trading System (63.txt lines 271-1013).
// APPROXIMATION (item 66) - multi-timeframe by construction:
//   the source scores a Daily ST (10/3), a 4H ST (7/3, request.security "240") and a 1H ST (7/3, "60").
//   A daily bar set cannot rebuild 4H/1H, so both are computed on the daily series with their own params
//   (7/3), which makes them one and the same series - their weights (7*swing + 6*scalp) therefore act as a
//   single signal. Daily ST is exact.
//   ta.vwap(close) is session-anchored and degenerates to close on daily bars; here it is a rolling
//   20-bar VWAP (sum(close*vol)/sum(vol)) so the component can still vote - also an approximation.
// Mode: Scalping (source default) - scalpingWeight 1.5, swingWeight 1.0, trendWeight 1.0,
//   buyThreshold 30, sellThreshold -30.
// state: long once totalScore >= buyThreshold, flat once totalScore <= sellThreshold, else hold.
export function state(b, Q = {}) {
  const cap = Q.cap || null;
  const n = b.length, o = new Int8Array(n);
  const op = b.map(x => x[1]), hi = b.map(x => x[2]), lo = b.map(x => x[3]), c = b.map(x => x[4]), vol = b.map(x => x[5]);
  const SW = 1.0, SC = 1.5, TW = 1.0; // Scalping mode weights
  const BUY = Q.buy ?? 30, SELL = Q.sell ?? -30;

  const sma = (a, L) => { const r = new Array(a.length).fill(NaN);
    for (let i = 0; i < a.length; i++) { if (i < L - 1) continue; let s = 0, ok = true;
      for (let j = i - L + 1; j <= i; j++) { if (isNaN(a[j])) { ok = false; break; } s += a[j]; }
      if (ok) r[i] = s / L; } return r; };
  const ema = (a, L) => { const r = new Array(a.length).fill(NaN); const k = 2 / (L + 1); let prev = NaN, s = 0, cnt = 0;
    for (let i = 0; i < a.length; i++) { if (isNaN(a[i])) continue;
      if (isNaN(prev)) { s += a[i]; cnt++; if (cnt === L) { prev = s / L; r[i] = prev; } }
      else { prev = a[i] * k + prev * (1 - k); r[i] = prev; } } return r; };
  const wma = (a, L) => { const r = new Array(a.length).fill(NaN); const d = L * (L + 1) / 2;
    for (let i = 0; i < a.length; i++) { if (i < L - 1) continue; let s = 0, ok = true;
      for (let j = 0; j < L; j++) { const v = a[i - j]; if (isNaN(v)) { ok = false; break; } s += v * (L - j); }
      if (ok) r[i] = s / d; } return r; };
  // NaN-tolerant RMA: counts valid values only, so an indicator-on-indicator chain
  // (e.g. rma(dx) where dx starts NaN) is not poisoned.
  const rma = (a, L) => { const r = new Array(a.length).fill(NaN); let s = 0, prev = NaN, cnt = 0;
    for (let i = 0; i < a.length; i++) { const x = a[i];
      if (isNaN(x)) { r[i] = prev; continue; }
      if (isNaN(prev)) { s += x; cnt++; if (cnt === L) { prev = s / L; r[i] = prev; } }
      else { prev = (prev * (L - 1) + x) / L; r[i] = prev; } } return r; };
  const hh = (a, L) => { const r = new Array(a.length).fill(NaN);
    for (let i = 0; i < a.length; i++) { if (i < L - 1) continue; let m = -Infinity;
      for (let j = i - L + 1; j <= i; j++) m = Math.max(m, a[j]); r[i] = m; } return r; };
  const ll = (a, L) => { const r = new Array(a.length).fill(NaN);
    for (let i = 0; i < a.length; i++) { if (i < L - 1) continue; let m = Infinity;
      for (let j = i - L + 1; j <= i; j++) m = Math.min(m, a[j]); r[i] = m; } return r; };
  const tr = new Array(n).fill(NaN);
  for (let i = 1; i < n; i++) tr[i] = Math.max(hi[i] - lo[i], Math.abs(hi[i] - c[i - 1]), Math.abs(lo[i] - c[i - 1]));
  const atr = (L) => rma(tr, L);

  // ── SuperTrend (source: bands on hl2, trend flips on close vs previous band)
  const superTrend = (period, mult) => {
    const A = atr(period), t = new Array(n).fill(0), src = b.map(x => (x[2] + x[3]) / 2);
    let up = NaN, dn = NaN, trend = 1;
    for (let i = 0; i < n; i++) {
      if (isNaN(A[i])) { t[i] = 0; continue; }
      const u = src[i] - mult * A[i], d = src[i] + mult * A[i];
      const up1 = isNaN(up) ? u : up, dn1 = isNaN(dn) ? d : dn;
      up = c[i - 1] > up1 ? Math.max(u, up1) : u;
      dn = c[i - 1] < dn1 ? Math.min(d, dn1) : d;
      if (trend === -1 && c[i] > dn1) trend = 1;
      else if (trend === 1 && c[i] < up1) trend = -1;
      t[i] = trend;
    }
    return t; };

  const stD = superTrend(Q.stDailyPeriod ?? 10, Q.stDailyMult ?? 3);
  const st4H = superTrend(Q.st4HPeriod ?? 7, Q.st4HMult ?? 3);
  const st1H = superTrend(Q.st1HPeriod ?? 7, Q.st1HMult ?? 3);

  // ── Range Filter
  const rfTrend = (() => {
    const per = Q.rfPeriod ?? 100, mult = Q.rfMult ?? 3, wper = per * 2 - 1;
    const diff = c.map((v, i) => i ? Math.abs(v - c[i - 1]) : NaN);
    const avrng = ema(diff, per), srng = ema(avrng, wper).map(v => v * mult);
    const t = new Array(n).fill(0); let filt = NaN;
    for (let i = 0; i < n; i++) {
      if (isNaN(srng[i])) continue;
      const prev = isNaN(filt) ? c[i] : filt;
      filt = c[i] > prev ? (c[i] - srng[i] < prev ? prev : c[i] - srng[i]) : (c[i] + srng[i] > prev ? prev : c[i] + srng[i]);
      t[i] = 0;
      if (i > 0 && !isNaN(srng[i - 1])) { const pf = i === 1 ? filt : undefined; }
    }
    // second pass for the direction (needs filt[i] vs filt[i-1])
    let filt2 = NaN, prevF = NaN;
    for (let i = 0; i < n; i++) {
      if (isNaN(srng[i])) { t[i] = 0; continue; }
      const prev = isNaN(filt2) ? c[i] : filt2;
      filt2 = c[i] > prev ? (c[i] - srng[i] < prev ? prev : c[i] - srng[i]) : (c[i] + srng[i] > prev ? prev : c[i] + srng[i]);
      t[i] = isNaN(prevF) ? 0 : filt2 > prevF ? 1 : filt2 < prevF ? -1 : 0;
      prevF = filt2;
    }
    return t; })();

  // ── Ichimoku (no displacement in the source's bull/bear test)
  const conv = (() => { const a = ll(lo, Q.conv ?? 9), b2 = hh(hi, Q.conv ?? 9); return a.map((v, i) => (v + b2[i]) / 2); })();
  const base = (() => { const a = ll(lo, Q.base ?? 26), b2 = hh(hi, Q.base ?? 26); return a.map((v, i) => (v + b2[i]) / 2); })();
  const lead1 = conv.map((v, i) => (v + base[i]) / 2);

  // ── Andean Oscillator
  const AP = Q.andeanPeriod ?? 50, AS = Q.andeanSignal ?? 9;
  const andean = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    if (i < AP) continue;
    let upSum = 0, dnSum = 0;
    for (let k = 0; k < AP; k++) { const d = c[i - k] - c[i - k - 1]; if (d > 0) upSum += d; else dnSum += -d; }
    const tot = upSum + dnSum;
    andean[i] = tot === 0 ? 0 : (upSum / tot * 100) - (dnSum / tot * 100);
  }
  const andeanSig = ema(andean, AS);

  // ── RSI
  const RL = Q.rsiLen ?? 14;
  const gain = new Array(n).fill(NaN), loss = new Array(n).fill(NaN);
  for (let i = 1; i < n; i++) { const d = c[i] - c[i - 1]; gain[i] = d > 0 ? d : 0; loss[i] = d < 0 ? -d : 0; }
  const ag = rma(gain, RL), al = rma(loss, RL);
  const rsi = ag.map((v, i) => isNaN(v) ? NaN : (al[i] === 0 ? 100 : 100 - 100 / (1 + v / al[i])));

  // ── MACD
  const mF = ema(c, Q.macdFast ?? 12), mS = ema(c, Q.macdSlow ?? 26);
  const macd = mF.map((v, i) => v - mS[i]);
  const sig = ema(macd, Q.macdSig ?? 9);
  const hist = macd.map((v, i) => v - sig[i]);

  // ── Stochastic
  const SK = Q.stochLen ?? 14;
  const rawK = (() => { const a = hh(hi, SK), b2 = ll(lo, SK);
    return c.map((v, i) => { if (isNaN(a[i])) return NaN; const r = a[i] - b2[i]; return r === 0 ? 50 : 100 * (v - b2[i]) / r; }); })();
  const kS = sma(rawK, Q.stochK ?? 3), dS = sma(kS, Q.stochD ?? 3);

  // ── CCI
  const CL = Q.cciLen ?? 20;
  const cci = (() => { const m = sma(c.map((v, i) => (hi[i] + lo[i] + v) / 3), CL);
    return c.map((v, i) => { if (isNaN(m[i])) return NaN;
      let dev = 0; for (let j = i - CL + 1; j <= i; j++) dev += Math.abs((hi[j] + lo[j] + c[j]) / 3 - m[i]);
      dev /= CL; return dev === 0 ? 0 : ((hi[i] + lo[i] + v) / 3 - m[i]) / (0.015 * dev); }); })();

  // ── MFI
  const ML = Q.mfiLen ?? 14;
  const mfi = (() => { const tp = c.map((v, i) => (hi[i] + lo[i] + v) / 3);
    const pos = new Array(n).fill(NaN), neg = new Array(n).fill(NaN);
    for (let i = 1; i < n; i++) { const f = tp[i] * vol[i]; pos[i] = tp[i] > tp[i - 1] ? f : 0; neg[i] = tp[i] < tp[i - 1] ? f : 0; }
    return c.map((v, i) => { if (i < ML) return NaN;
      let p = 0, q = 0; for (let j = i - ML + 1; j <= i; j++) { p += pos[j]; q += neg[j]; }
      return q === 0 ? 100 : 100 - 100 / (1 + p / q); }); })();

  // ── OBV
  const obv = new Array(n).fill(0);
  for (let i = 1; i < n; i++) obv[i] = obv[i - 1] + (c[i] > c[i - 1] ? vol[i] : c[i] < c[i - 1] ? -vol[i] : 0);
  const obvMA = sma(obv, Q.obvLen ?? 20);

  // ── CMF
  const CML = Q.cmfLen ?? 20;
  const mfv = c.map((v, i) => { const r = hi[i] - lo[i]; return r === 0 ? 0 : vol[i] * ((v - lo[i] - (hi[i] - v)) / r); });
  const volSMA = sma(vol, CML); const cmf = sma(mfv, CML).map((v, i) => v / (volSMA[i] || NaN));

  // ── VWAP (rolling 20 bars - approximation, see header)
  const VW = Q.vwapLen ?? 20;
  const vwap = (() => { const pv = c.map((v, i) => v * vol[i]);
    const spv = sma(pv, VW), sv = sma(vol, VW);
    return spv.map((v, i) => v / sv[i]); })();

  // ── EMA ribbon / HMA / SMA ribbon / fast EMA
  const e20 = ema(c, Q.emaFast ?? 20), e50 = ema(c, Q.emaMid ?? 50), e200 = ema(c, Q.emaSlow ?? 200);
  const HL = Q.hmaLen ?? 21;
  const hull = (() => { const a = wma(c, Math.round(HL / 2)), b2 = wma(c, HL);
    const d = a.map((v, i) => 2 * v - b2[i]);
    return wma(d, Math.round(Math.sqrt(HL))); })();
  const s1 = sma(c, Q.sma1 ?? 10), s2 = sma(c, Q.sma2 ?? 20), s3 = sma(c, Q.sma3 ?? 50);
  const f1 = ema(c, Q.fastEMA1 ?? 3), f2 = ema(c, Q.fastEMA2 ?? 5);

  // ── DMI (DI cross and ADX share ta.dmi(14,14))
  const DL = Q.diLen ?? 14;
  const pdm = new Array(n).fill(NaN), ndm = new Array(n).fill(NaN);
  for (let i = 1; i < n; i++) { const up = hi[i] - hi[i - 1], dn = lo[i - 1] - lo[i];
    pdm[i] = up > dn && up > 0 ? up : 0; ndm[i] = dn > up && dn > 0 ? dn : 0; }
  const trur = rma(tr, DL), pdi = rma(pdm, DL), ndi = rma(ndm, DL);
  const dip = trur.map((v, i) => v ? 100 * pdi[i] / v : NaN), dim = trur.map((v, i) => v ? 100 * ndi[i] / v : NaN);
  const dx = dip.map((v, i) => (v + dim[i]) > 0 ? 100 * Math.abs(v - dim[i]) / (v + dim[i]) : NaN);
  const adx = rma(dx, DL);

  // ── TRIX
  const TL = Q.trixLen ?? 18;
  const t1 = ema(c, TL), t2 = ema(t1, TL), t3 = ema(t2, TL);
  const trix = t3.map((v, i) => i && t3[i - 1] ? 10000 * (v - t3[i - 1]) / t3[i - 1] : NaN);

  // ── Aroon
  const AR = Q.aroonLen ?? 14;
  const aroonUp = (() => { const r = new Array(n).fill(NaN);
    for (let i = AR; i < n; i++) { let best = -Infinity, bi = i;
      for (let j = i - AR; j <= i; j++) if (hi[j] > best) { best = hi[j]; bi = j; }
      r[i] = 100 * (bi - (i - AR)) / AR; } return r; })();
  const aroonDn = (() => { const r = new Array(n).fill(NaN);
    for (let i = AR; i < n; i++) { let best = Infinity, bi = i;
      for (let j = i - AR; j <= i; j++) if (lo[j] < best) { best = lo[j]; bi = j; }
      r[i] = 100 * (bi - (i - AR)) / AR; } return r; })();

  // ── Parabolic SAR
  const psar = (() => { const r = new Array(n).fill(NaN);
    let up = true, af = Q.psarStart ?? 0.02, ep = hi[0], sar = lo[0];
    const inc = Q.psarInc ?? 0.02, max = Q.psarMax ?? 0.2;
    for (let i = 1; i < n; i++) {
      sar = sar + af * (ep - sar);
      if (up) { if (lo[i] < sar) { up = false; sar = ep; ep = lo[i]; af = inc; } else if (hi[i] > ep) { ep = hi[i]; af = Math.min(af + inc, max); } }
      else { if (hi[i] > sar) { up = true; sar = ep; ep = hi[i]; af = inc; } else if (lo[i] < ep) { ep = lo[i]; af = Math.min(af + inc, max); } }
      r[i] = sar;
    } return r; })();

  // ── Bollinger / Keltner / Donchian
  const BL = Q.bbLen ?? 20, BM = Q.bbMult ?? 2;
  const bbBasis = sma(c, BL);
  const bbDev = (() => { const r = new Array(n).fill(NaN);
    for (let i = BL - 1; i < n; i++) { let s = 0; for (let j = i - BL + 1; j <= i; j++) s += (c[j] - bbBasis[i]) ** 2; r[i] = Math.sqrt(s / BL) * BM; } return r; })();
  const KL = Q.keltLen ?? 20, KM = Q.keltMult ?? 2;
  const keltBasis = ema(c, KL), keltATR = atr(KL);
  const DL2 = Q.donLen ?? 20;
  const donUp = hh(hi, DL2), donLo = ll(lo, DL2);

  // ── ATR regime
  const AL = Q.atrLen ?? 14;
  const atrV = atr(AL), atrSMA = sma(atrV, 20);

  // ── Volume
  const avgVol = sma(vol, Q.volLen ?? 20);

  let prev = 0;
  for (let i = 0; i < n; i++) {
    if (isNaN(rsi[i]) || isNaN(macd[i]) || isNaN(kS[i]) || isNaN(cci[i]) || isNaN(adx[i]) || isNaN(e200[i]) || isNaN(andeanSig[i]) || isNaN(donUp[i]) || isNaN(atrSMA[i])) { o[i] = 0; continue; }
    let sc = 0;
    // SuperTrends
    sc += (stD[i] === 1 ? 8 : -8) * TW;
    sc += (st4H[i] === 1 ? 7 : -7) * SW;
    sc += (st1H[i] === 1 ? 6 : -6) * SC;
    // Range filter
    sc += (rfTrend[i] === 1 ? 7 : rfTrend[i] === -1 ? -7 : 0) * SC;
    // Ichimoku
    const ichiBull = conv[i] > base[i] && c[i] > lead1[i];
    const ichiBear = conv[i] < base[i] && c[i] < lead1[i];
    sc += (ichiBull ? 6 : ichiBear ? -6 : 0) * TW;
    // Andean
    const anBull = andean[i] > andeanSig[i] && andean[i] > 0;
    const anBear = andean[i] < andeanSig[i] && andean[i] < 0;
    sc += (anBull ? 5 : anBear ? -5 : 0) * SC;
    // RSI (50..70 bull, 30..50 bear)
    sc += (rsi[i] > 50 && rsi[i] < (Q.rsiOB ?? 70)) ? 4 : (rsi[i] < 50 && rsi[i] > (Q.rsiOS ?? 30)) ? -4 : 0;
    // MACD
    sc += (macd[i] > sig[i] && hist[i] > 0) ? 5 : (macd[i] < sig[i] && hist[i] < 0) ? -5 : 0;
    // Stochastic
    sc += ((kS[i] > dS[i] && kS[i] < 80) ? 4 : (kS[i] < dS[i] && kS[i] > 20) ? -4 : 0) * SC;
    // CCI
    sc += (cci[i] > 0 && cci[i] < 100) ? 3 : (cci[i] < 0 && cci[i] > -100) ? -3 : 0;
    // EMA ribbon
    sc += (c[i] > e20[i] && e20[i] > e50[i] && e50[i] > e200[i]) ? 6 : (c[i] < e20[i] && e20[i] < e50[i] && e50[i] < e200[i]) ? -6 : 0;
    // HMA
    sc += ((c[i] > hull[i] && hull[i] > hull[i - 1]) ? 7 : (c[i] < hull[i] && hull[i] < hull[i - 1]) ? -7 : 0) * SC;
    // VWAP
    sc += c[i] > vwap[i] ? 3 : c[i] < vwap[i] ? -3 : 0;
    // SMA ribbon
    sc += ((s1[i] > s2[i] && s2[i] > s3[i]) ? 5 : (s1[i] < s2[i] && s2[i] < s3[i]) ? -5 : 0) * SW;
    // Fast EMA cross
    sc += (f1[i] > f2[i] ? 8 : -8) * SC;
    // DI cross
    sc += (dip[i] > dim[i] ? 6 : dip[i] < dim[i] ? -6 : 0) * TW;
    // ADX
    sc += ((dip[i] > dim[i] && adx[i] > (Q.adxTh ?? 25)) ? 5 : (dim[i] > dip[i] && adx[i] > (Q.adxTh ?? 25)) ? -5 : 0) * TW;
    // TRIX
    sc += (trix[i] > 0 && trix[i] > trix[i - 1]) ? 5 : (trix[i] < 0 && trix[i] < trix[i - 1]) ? -5 : 0;
    // Aroon
    sc += ((aroonUp[i] > aroonDn[i] && aroonUp[i] > 70) ? 6 : (aroonDn[i] > aroonUp[i] && aroonDn[i] > 70) ? -6 : 0) * TW;
    // PSAR
    sc += psar[i] < c[i] ? 5 : psar[i] > c[i] ? -5 : 0;
    // MFI
    sc += (mfi[i] > 50 && mfi[i] < 80) ? 4 : (mfi[i] < 50 && mfi[i] > 20) ? -4 : 0;
    // OBV
    sc += obv[i] > obvMA[i] ? 3 : obv[i] < obvMA[i] ? -3 : 0;
    // CMF
    sc += cmf[i] > 0 ? 4 : cmf[i] < 0 ? -4 : 0;
    // Volume
    const highVol = vol[i] > avgVol[i];
    sc += (highVol && c[i] > op[i]) ? 3 : (highVol && c[i] < op[i]) ? -3 : 0;
    // Bands
    const bbU = bbBasis[i] + bbDev[i], bbL = bbBasis[i] - bbDev[i];
    sc += (c[i] < bbL || (c[i] > bbBasis[i] && c[i] < bbU)) ? 3 : (c[i] > bbU || (c[i] < bbBasis[i] && c[i] > bbL)) ? -3 : 0;
    sc += c[i] > keltBasis[i] ? 3 : c[i] < keltBasis[i] ? -3 : 0;
    const donBasis = (donUp[i] + donLo[i]) / 2;
    sc += c[i] > donBasis ? 3 : c[i] < donBasis ? -3 : 0;
    // ATR regime
    sc += atrV[i] > atrSMA[i] * 1.2 ? 2 : atrV[i] < atrSMA[i] * 0.8 ? -2 : 0;

    if (cap) cap[i] = sc;
    prev = sc >= BUY ? 1 : sc <= SELL ? 0 : prev;
    o[i] = prev;
  }
  return o;
}

// سلسلة سكور AMTS نفسها (بند 12/50 وطلب المالك 3:37 م: خروج عند -15 و-30).
export function scoreSeries(b, Q = {}) { const n = b.length; const cap = new Float64Array(n); state(b, { ...Q, cap }); return cap; }
