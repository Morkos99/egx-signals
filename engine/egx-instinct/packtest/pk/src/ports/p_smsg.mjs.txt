// #37 Smart Money Structure | GainzAlgo (37.txt, 424 lines) - rebuilt port.
// The script is an indicator: it paints BUY/SELL signals and sets TP/SL levels that nothing ever
// checks (grep of 37.txt: tp_buy_level / sl_buy_level / tp_sell_level / sl_sell_level are assigned
// and never read again). So the only state the script defines is its signal sequence:
//   BUY  -> long until the next SELL, SELL -> flat until the next BUY.
// Ported configuration = the script's own defaults:
//   pivot length 5, momentum threshold 0.01% scaled by ATR/close, min signal distance 5 bars,
//   higher-TF filter "5M", lower-TF filter "5M", volume filter on (vol > SMA50 and SMA5(vol) rising),
//   breakout filter on (close beyond the 5-bar high/low of the previous bar), repeated-signal
//   restriction on with the "5M" trend, Get Ready signals off (they never set a signal anyway).
// APPROXIMATION (recorded): the 7 request.security trend reads (1M/5M/15M/30M/1H/4H/D of close vs
//   EMA20 and VWAP) are rebuilt by resampling. A timeframe at or below the bar interval uses that
//   bar's own bucket (a closed bar is a closed bucket); a coarser timeframe uses the last closed
//   bucket. VWAP is the day-cumulative VWAP on the base series for every timeframe, since Pine's
//   ta.vwap resets each session; on a daily series that makes every trend row the same bar.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const op = b.map(x => x[1]), h = b.map(x => x[2]), l = b.map(x => x[3]), c = b.map(x => x[4]), v = b.map(x => x[5]);
  const ts = b.map(x => { const t = x[0]; return typeof t === 'number' ? t : Date.parse(t); });
  const L = Q.pivotLength ?? 5, MINBAR = Q.minSignalDistance ?? 5, MOMB = Q.momThresholdBase ?? 0.01;
  const VOL_L = Q.volLong ?? 50, VOL_S = Q.volShort ?? 5, BRK = Q.breakout ?? 5;

  const nanArr = () => new Array(n).fill(NaN);
  const sma = (s, k) => { const r = nanArr(); const f = s.findIndex(x => !isNaN(x)); if (f < 0) return r;
    for (let i = f + k - 1; i < n; i++) { let sum = 0, ok = true;
      for (let j = i - k + 1; j <= i; j++) { const x = s[j]; if (isNaN(x)) { ok = false; break; } sum += x; }
      if (ok) r[i] = sum / k; } return r; };
  const ema = (s, k) => { const r = nanArr(); const f = s.findIndex(x => !isNaN(x)); if (f < 0) return r;
    let prev = NaN, sum = 0, cnt = 0;
    for (let i = f; i < n; i++) { const x = s[i]; if (isNaN(x)) { r[i] = prev; continue; }
      if (isNaN(prev)) { sum += x; cnt++; if (cnt === k) { prev = sum / k; r[i] = prev; } }
      else { prev = (x * 2 + prev * (k - 1)) / (k + 1); r[i] = prev; } } return r; };
  const rma = (s, k) => { const r = nanArr(); const f = s.findIndex(x => !isNaN(x)); if (f < 0) return r;
    let prev = NaN, sum = 0, cnt = 0;
    for (let i = f; i < n; i++) { const x = s[i]; if (isNaN(x)) { r[i] = prev; continue; }
      if (isNaN(prev)) { sum += x; cnt++; if (cnt === k) { prev = sum / k; r[i] = prev; } }
      else { prev = (prev * (k - 1) + x) / k; r[i] = prev; } } return r; };

  // ATR(14) with the script's na fallback
  const tr = nanArr();
  for (let i = 1; i < n; i++) tr[i] = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
  const atrRaw = rma(tr, 14), atr = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) atr[i] = isNaN(atrRaw[i]) && i > 0 ? h[i] - l[i] : atrRaw[i];
  const volatility_factor = c.map((x, i) => atr[i] / x);
  const momentum_threshold = volatility_factor.map(x => MOMB * (1 + x * 2));
  const price_change = c.map((x, i) => i === 0 ? NaN : ((x - c[i - 1]) / c[i - 1]) * 100);

  // day-cumulative VWAP (Pine ta.vwap resets per session)
  const dayKey = ts.map(t => isNaN(t) ? '' : new Date(t).toISOString().slice(0, 10));
  const vwap = nanArr();
  { let curDay = null, pv = 0, vv = 0;
    for (let i = 0; i < n; i++) { if (dayKey[i] !== curDay) { curDay = dayKey[i]; pv = 0; vv = 0; }
      const tp = (h[i] + l[i] + c[i]) / 3; pv += tp * v[i]; vv += v[i]; vwap[i] = vv > 0 ? pv / vv : tp; } }

  // bar spacing (median delta) to decide same-bucket vs last-closed-bucket
  const deltas = []; for (let i = 1; i < Math.min(n, 500); i++) if (!isNaN(ts[i]) && !isNaN(ts[i - 1])) deltas.push(ts[i] - ts[i - 1]);
  deltas.sort((x, y) => x - y);
  const barMs = deltas.length ? deltas[Math.floor(deltas.length / 2)] : 86400000;

  const tfTrend = (tfMin) => {
    const ms = tfMin * 60000, sameBucket = ms <= barMs * 1.5;
    const keys = [], bucket = new Map();
    for (let i = 0; i < n; i++) { const t = ts[i]; if (isNaN(t)) continue;
      const k = Math.floor(t / ms); let g = bucket.get(k);
      if (!g) { g = { k, c: c[i] }; bucket.set(k, g); keys.push(k); } else g.c = c[i]; }
    keys.sort((x, y) => x - y);
    const Cb = keys.map(k => bucket.get(k).c), e = ema(Cb, 20);
    const idx = new Map(keys.map((k, i) => [k, i]));
    const out = new Int8Array(n);
    for (let i = 0; i < n; i++) { const k = Math.floor(ts[i] / ms), j = idx.get(k);
      let jj; if (j === undefined) jj = 0; else jj = sameBucket ? j : Math.max(0, j - 1);
      const ev = e[jj], cv = Cb[jj], vw = vwap[i];
      out[i] = (isNaN(ev) || isNaN(vw)) ? 0 : (c[i] > ev && c[i] > vw) ? 1 : (c[i] < ev && c[i] < vw) ? -1 : 0; }
    return out; };
  const t1 = tfTrend(1), t5 = tfTrend(5), t15 = tfTrend(15), t30 = tfTrend(30), t60 = tfTrend(60), t240 = tfTrend(240), tD = tfTrend(1440);

  const pivotHigh = (k) => { const r = nanArr();
    for (let i = k * 2; i < n; i++) { const p = i - k; let ok = true;
      for (let j = 1; j <= k; j++) { if (!(h[p] > h[p - j]) || !(h[p] >= h[p + j])) { ok = false; break; } }
      if (ok) r[i] = h[p]; } return r; };
  const pivotLow = (k) => { const r = nanArr();
    for (let i = k * 2; i < n; i++) { const p = i - k; let ok = true;
      for (let j = 1; j <= k; j++) { if (!(l[p] < l[p - j]) || !(l[p] <= l[p + j])) { ok = false; break; } }
      if (ok) r[i] = l[p]; } return r; };
  const ph = pivotHigh(L), pl = pivotLow(L);

  const volAvg50 = sma(v, VOL_L), volShort = sma(v, VOL_S);
  const hiBrk = (k) => { const r = nanArr(); for (let i = k - 1; i < n; i++) { let m = -Infinity; for (let j = i - k + 1; j <= i; j++) m = Math.max(m, h[j]); r[i] = m; } return r; };
  const loBrk = (k) => { const r = nanArr(); for (let i = k - 1; i < n; i++) { let m = Infinity; for (let j = i - k + 1; j <= i; j++) m = Math.min(m, l[j]); r[i] = m; } return r; };
  const highestBreakout = hiBrk(BRK), lowestBreakout = loBrk(BRK);

  const HTF = Q.higherTf ?? t5, LTF = Q.lowerTf ?? t5, RTF = Q.restrictTf ?? t5;
  let last_high = NaN, last_low = NaN, last_signal_bar = -MINBAR - 1, last_signal = 'Neutral', last_trend = 0;
  let pos = 0;
  for (let i = 0; i < n; i++) {
    if (!isNaN(ph[i])) last_high = ph[i];
    if (!isNaN(pl[i])) last_low = pl[i];
    const higher = HTF[i], lower = LTF[i], rtf = RTF[i];
    const volCondition = !isNaN(volAvg50[i]) && !isNaN(volShort[i]) && !isNaN(volShort[i - 1])
      && v[i] > volAvg50[i] && (volShort[i] - volShort[i - 1]) > 0;
    const early_buy = !isNaN(price_change[i]) && price_change[i] > momentum_threshold[i];
    const early_sell = !isNaN(price_change[i]) && price_change[i] < -momentum_threshold[i];
    const buy_trend_ok = higher === 1, sell_trend_ok = higher === -1;
    const buy_lower_tf_ok = lower !== -1 && lower !== 0, sell_lower_tf_ok = lower !== 1 && lower !== 0;
    const buy_breakout_ok = !isNaN(highestBreakout[i - 1]) && c[i] > highestBreakout[i - 1];
    const sell_breakout_ok = !isNaN(lowestBreakout[i - 1]) && c[i] < lowestBreakout[i - 1];
    const buy_allowed = last_signal !== 'Buy' || (last_signal === 'Buy' && rtf !== last_trend && rtf !== 1);
    const sell_allowed = last_signal !== 'Sell' || (last_signal === 'Sell' && rtf !== last_trend && rtf !== -1);
    const dist = (i - last_signal_bar) >= MINBAR;
    const buy_condition = early_buy && dist && buy_trend_ok && buy_lower_tf_ok && volCondition && buy_breakout_ok && buy_allowed;
    const sell_condition = early_sell && dist && sell_trend_ok && sell_lower_tf_ok && volCondition && sell_breakout_ok && sell_allowed;
    if (buy_condition) { last_signal = 'Buy'; last_signal_bar = i; last_trend = rtf; pos = 1; }
    else if (sell_condition) { last_signal = 'Sell'; last_signal_bar = i; last_trend = rtf; pos = 0; }
    o[i] = pos;
  }
  return o;
}
