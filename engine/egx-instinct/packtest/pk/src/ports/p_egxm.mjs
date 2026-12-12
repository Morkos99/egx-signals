// #11 EGX Master Strategy v4.0 (11.txt, 1699 lines) - ported state.
// Ported configuration = the script's own defaults:
//   i_strategy="Trend Following", i_entryBasis="Strategy Default",
//   i_exitBasis="Strategy Default", i_signalFilter="Medium",
//   EGX filter ON (10% price limit, 100k min volume),
//   SL = ATR(14) x 2.0, TP1/2/3 = 1.5/2.5/3.5 x risk, trailing 1.5 x ATR,
//   break-even stop to entry after TP1, process_orders_on_close=true.
// Signal chain (lines 1150-1160, 1330-1340):
//   finalBuy  = trendBuyCondition  = maGoldenCross & stBullish & strongTrend & adxBullish & egxFilterPassed
//   finalSell = trendSellCondition = maDeathCross  & stBearish & strongTrend & adxBearish
//   (activeStrongBuy = strongBuy is a strict subset of trendBuyCondition, and every extra filter
//    defaults OFF, so "Medium" and the strong branch collapse to the same buy signal.)
// Exits (lines 1345-1358): bracket stop=longSL, limit=TP2, trailing 1.5xATR, and after TP1 the
//   stop moves to entry with limit=TP3.
// APPROXIMATION (recorded, not silent): the other 10 selectable strategies and the 8 entry/exit
//   basis overrides are NOT ported - only the default path above. The multi-timeframe block
//   (request.security D) is dropped: on a single series it would read the same bar. Pivot Points
//   (request.security D high[1]) collapse to the previous bar. Dashboard/plots have no signal effect.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]), v = b.map(x => x[5]);
  const F = Q.stMult ?? 3.0, STL = Q.stAtr ?? 10, ADXL = Q.adxLen ?? 14, ADXT = Q.adxThreshold ?? 25;
  const SLM = Q.slAtrMult ?? 2.0, TP1 = Q.tp1 ?? 1.5, TP2 = Q.tp2 ?? 2.5, TP3 = Q.tp3 ?? 3.5;
  const TRM = Q.trailAtrMult ?? 1.5, LIM = Q.priceLimit ?? 10, MINV = Q.minVolume ?? 100000;

  const nanArr = () => new Array(n).fill(NaN);
  const sma = (s, L) => { const r = nanArr(); let sum = 0;
    for (let i = 0; i < n; i++) { sum += s[i]; if (i >= L) sum -= s[i - L];
      if (i >= L - 1) r[i] = sum / L; } return r; };
  const ema = (s, L) => { const r = nanArr(); let prev = NaN, sum = 0;
    for (let i = 0; i < n; i++) {
      if (i < L) { sum += s[i]; if (i === L - 1) { prev = sum / L; r[i] = prev; } }
      else { prev = (s[i] * 2 + prev * (L - 1)) / (L + 1); r[i] = prev; } } return r; };
  const rma = (s, L) => { const r = nanArr(); let prev = NaN, sum = 0, cnt = 0;
    for (let i = 0; i < n; i++) { const x = s[i];
      if (isNaN(x)) { r[i] = prev; continue; }
      if (isNaN(prev)) { sum += x; cnt++; if (cnt === L) { prev = sum / L; r[i] = prev; } }
      else { prev = (prev * (L - 1) + x) / L; r[i] = prev; } } return r; };

  // true range
  const tr = nanArr();
  for (let i = 1; i < n; i++) tr[i] = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
  const atr14 = rma(tr, 14);
  const atrST = rma(tr, STL);

  // moving averages (i_maFastType EMA 9, i_maMidType EMA 21, i_maSlowType SMA 50, ma200 SMA 200)
  const maFast = ema(c, 9), maSlow = sma(c, 50);
  const ma200 = sma(c, 200);

  // ta.supertrend(mult, atrLen): dir=1 bull / -1 bear (Pine convention)
  const stDir = new Int8Array(n);
  { let up = NaN, dn = NaN, st = NaN, dir = 0;
    for (let i = 0; i < n; i++) {
      const a = atrST[i];
      if (isNaN(a) || i === 0) { stDir[i] = dir; continue; }
      const ub0 = c[i] + F * a, lb0 = c[i] - F * a;
      const prevL = isNaN(dn) ? lb0 : dn, prevU = isNaN(up) ? ub0 : up;
      const lb = (lb0 > prevL || c[i - 1] < prevL) ? lb0 : prevL;
      const ub = (ub0 < prevU || c[i - 1] > prevU) ? ub0 : prevU;
      if (isNaN(st) || st === prevU) dir = c[i] > ub ? 1 : -1;
      else dir = c[i] < lb ? -1 : 1;
      st = dir === 1 ? lb : ub; up = ub; dn = lb; stDir[i] = dir; } }
  const stBull = i => stDir[i] === 1, stBear = i => stDir[i] === -1;
  const stBuy = i => stBull(i) && i > 0 && stBear(i - 1);
  const stSell = i => stBear(i) && i > 0 && stBull(i - 1);

  // ta.dmi(len,len) -> diPlus, diMinus, adx (Wilder)
  const pdm = nanArr(), mdm = nanArr();
  for (let i = 1; i < n; i++) {
    const up = h[i] - h[i - 1], dn = l[i - 1] - l[i];
    pdm[i] = (up > dn && up > 0) ? up : 0;
    mdm[i] = (dn > up && dn > 0) ? dn : 0; }
  const sTR = rma(tr, ADXL), sP = rma(pdm, ADXL), sM = rma(mdm, ADXL);
  const diP = nanArr(), diM = nanArr(), dx = nanArr();
  for (let i = 0; i < n; i++) {
    if (isNaN(sTR[i]) || sTR[i] === 0) continue;
    diP[i] = 100 * sP[i] / sTR[i]; diM[i] = 100 * sM[i] / sTR[i];
    const s = diP[i] + diM[i];
    dx[i] = s === 0 ? 0 : 100 * Math.abs(diP[i] - diM[i]) / s; }
  const adx = rma(dx, ADXL);
  const strongTrend = i => !isNaN(adx[i]) && adx[i] > ADXT;
  const adxBull = i => !isNaN(diP[i]) && diP[i] > diM[i];
  const adxBear = i => !isNaN(diM[i]) && diM[i] > diP[i];

  const egxOK = i => { if (i < 1) return false;
    const chg = Math.abs((c[i] - c[i - 1]) / c[i - 1] * 100);
    return chg <= LIM && v[i] >= MINV; };

  const xUp = (a, i, j) => i > 0 && a[i] > j[i] && a[i - 1] <= j[i - 1];
  const xDn = (a, i, j) => i > 0 && a[i] < j[i] && a[i - 1] >= j[i - 1];

  // --- strategy execution: bracket + trailing + break-even, entries at the signal bar's close
  let pos = 0, entry = NaN, sl = NaN, tp1 = NaN, tp2 = NaN, tp3 = NaN, trailOff = NaN, maxHigh = NaN;
  for (let i = 0; i < n; i++) {
    if (isNaN(maFast[i]) || isNaN(maSlow[i]) || isNaN(ma200[i]) || isNaN(adx[i])) { o[i] = pos; continue; }
    const buySig = xUp(maFast, i, maSlow) && stBull(i) && strongTrend(i) && adxBull(i) && egxOK(i);
    const sellSig = xDn(maFast, i, maSlow) && stBear(i) && strongTrend(i) && adxBear(i);
    if (pos === 1) {
      // intrabar bracket, stop side first (pessimistic)
      const a = atr14[i];
      if (!isNaN(a)) {
        if (l[i] <= sl) { pos = 0; o[i] = 0; }
        else if (!isNaN(maxHigh)) {
          const trail = maxHigh - trailOff;
          if (l[i] <= trail) { pos = 0; o[i] = 0; }
          else if (h[i] >= tp2) { pos = 0; o[i] = 0; }
        }
      }
      if (pos === 1) {
        if (h[i] >= tp1 && sl < entry) { sl = entry; tp2 = tp3; }   // break-even after TP1
        if (sellSig) { pos = 0; o[i] = 0; continue; }
        maxHigh = isNaN(maxHigh) ? h[i] : Math.max(maxHigh, h[i]);
        o[i] = 1; continue;
      }
    }
    if (pos === 0) {
      if (buySig) {
        entry = c[i]; const a = atr14[i];
        const risk = isNaN(a) ? NaN : a * SLM;
        sl = isNaN(risk) ? NaN : entry - risk;
        tp1 = entry + risk * TP1; tp2 = entry + risk * TP2; tp3 = entry + risk * TP3;
        trailOff = isNaN(a) ? NaN : a * TRM;
        maxHigh = h[i]; pos = 1; o[i] = 1;
      } else o[i] = 0;
    } else o[i] = pos;
  }
  return o;
}
