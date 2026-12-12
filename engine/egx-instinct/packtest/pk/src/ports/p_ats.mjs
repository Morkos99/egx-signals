// ats: "Advanced Trading System" — his saved copy (pine_saved, 965 lines; the code's own title is
// "Elite Trading System - Volume Profile"), ported 6 Dec 2026 (item 81, the 20).
// Faithful to the strategy block: a 12-point confluence score (minConfluence 7), with the trend, volume and
// smart-money filters he requires on by default, and BUY/SELL from longCondition/shortCondition.
// Smart money = price inside a live bullish/bearish FVG or order block, built exactly as the script builds them
// (gap > fvgMinGap in stdev-200 units and high volume for an FVG; body > 60% and volume > 1.8x SMA20 plus a
// reversal bar for an OB) and removed when the script removes them. NOTE: the script's nearX flags are `var`
// and never reset, so once a zone of a kind has existed the flag stays true; that is ported as it is.
// The volume-profile boxes, the dashboard and the strategy's own stop/target orders are drawing/order logic
// and carry no state here.
// State: 1 after a longCondition until a shortCondition, else 0.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const emaF = Q.emaF ?? 21, emaS = Q.emaS ?? 55, emaT = Q.emaT ?? 200;
  const rsiLen = Q.rsiLen ?? 14, adxLen = Q.adxLen ?? 14;
  const macdF = Q.macdF ?? 12, macdS = Q.macdS ?? 26, macdSig = Q.macdSig ?? 9;
  const minConf = Q.minConf ?? 7, minVolMult = Q.minVolMult ?? 1.5;
  const reqVol = Q.reqVol ?? true, reqSM = Q.reqSM ?? true, reqTrend = Q.reqTrend ?? true, reqDICross = Q.reqDICross ?? false;
  const fvgMinGap = Q.fvgMinGap ?? 0.5, obMinBody = Q.obMinBody ?? 60, obVolMult = Q.obVolMult ?? 1.8;

  const ema = (len) => { const a = new Float64Array(n); const k = 2 / (len + 1); let prev = NaN; for (let i = 0; i < n; i++) { const c = b[i][4]; prev = Number.isFinite(prev) ? c * k + prev * (1 - k) : c; a[i] = prev; } return a; };
  const e21 = ema(emaF), e55 = ema(emaS), e200 = ema(emaT);
  const rsi = new Float64Array(n);
  { let ag = 0, al = 0; for (let i = 0; i < n; i++) { const c = b[i][4], p = i ? b[i - 1][4] : c, ch = c - p; const g = ch > 0 ? ch : 0, l2 = ch < 0 ? -ch : 0;
      if (i === rsiLen) { ag = g / rsiLen; al = l2 / rsiLen; } else if (i > rsiLen) { ag = (ag * (rsiLen - 1) + g) / rsiLen; al = (al * (rsiLen - 1) + l2) / rsiLen; }
      rsi[i] = i < rsiLen ? NaN : (al === 0 ? 100 : 100 - 100 / (1 + ag / al)); } }
  const emaOf = (src, len) => { const a = new Float64Array(n); const k = 2 / (len + 1); let prev = NaN; for (let i = 0; i < n; i++) { prev = Number.isFinite(prev) ? src[i] * k + prev * (1 - k) : src[i]; a[i] = prev; } return a; };
  const macdLine = new Float64Array(n);
  { const f = emaOf(b.map(r => r[4]), macdF), s = emaOf(b.map(r => r[4]), macdS); for (let i = 0; i < n; i++) macdLine[i] = f[i] - s[i]; }
  const signal = emaOf(macdLine, macdSig);
  const hist = new Float64Array(n); for (let i = 0; i < n; i++) hist[i] = macdLine[i] - signal[i];
  // DMI
  const diP = new Float64Array(n), diM = new Float64Array(n), adx = new Float64Array(n);
  { let trS = 0, pS = 0, mS = 0, adxS = NaN, dxS = NaN;
    for (let i = 0; i < n; i++) {
      const c = b[i][4], pc = i ? b[i - 1][4] : c, hh = b[i][2], ll = b[i][3], ph = i ? b[i - 1][2] : hh, pl = i ? b[i - 1][3] : ll;
      const tr = Math.max(hh - ll, Math.abs(hh - pc), Math.abs(ll - pc));
      const up = hh - ph, dn = pl - ll;
      const pdm = up > dn && up > 0 ? up : 0, mdm = dn > up && dn > 0 ? dn : 0;
      if (i < adxLen) { trS += tr; pS += pdm; mS += mdm; }
      else { trS = trS - trS / adxLen + tr; pS = pS - pS / adxLen + pdm; mS = mS - mS / adxLen + mdm; }
      diP[i] = trS > 0 ? 100 * pS / trS : 0; diM[i] = trS > 0 ? 100 * mS / trS : 0;
      const sum = diP[i] + diM[i], dx = sum > 0 ? 100 * Math.abs(diP[i] - diM[i]) / sum : 0;
      if (i >= adxLen * 2 - 1) { dxS = Number.isFinite(dxS) ? (dxS * (adxLen - 1) + dx) / adxLen : dx; adx[i] = dxS; } else adx[i] = NaN;
    } }
  const volSMA = new Float64Array(n);
  { for (let i = 0; i < n; i++) { const k0 = Math.max(0, i - 19); let s = 0; for (let k = k0; k <= i; k++) s += b[k][5]; volSMA[i] = s / (i - k0 + 1); } }
  const stochK = new Float64Array(n);
  { for (let i = 0; i < n; i++) { if (i < 14 || !Number.isFinite(rsi[i])) { stochK[i] = NaN; continue; } let hi = -Infinity, lo = Infinity; for (let k = i - 13; k <= i; k++) { if (rsi[k] > hi) hi = rsi[k]; if (rsi[k] < lo) lo = rsi[k]; } stochK[i] = hi > lo ? 100 * (rsi[i] - lo) / (hi - lo) : 0; } }
  const stochD = new Float64Array(n);
  { for (let i = 0; i < n; i++) { if (i < 2 || !Number.isFinite(stochK[i]) || !Number.isFinite(stochK[i - 2])) { stochD[i] = NaN; continue; } stochD[i] = (stochK[i] + stochK[i - 1] + stochK[i - 2]) / 3; } }
  const mfi = new Float64Array(n);
  { for (let i = 0; i < n; i++) { if (i < 14) { mfi[i] = NaN; continue; } let pf = 0, nf = 0; for (let k = i - 13; k <= i; k++) { const tp = (b[k][2] + b[k][3] + b[k][4]) / 3, ptp = (b[k - 1][2] + b[k - 1][3] + b[k - 1][4]) / 3, f = tp * b[k][5]; if (tp > ptp) pf += f; else if (tp < ptp) nf += f; } mfi[i] = nf === 0 ? 100 : 100 - 100 / (1 + pf / nf); } }
  const sd200 = (i, arr) => { if (i < 200) return NaN; let m = 0; for (let k = i - 199; k <= i; k++) m += arr[k]; m /= 200; let v = 0; for (let k = i - 199; k <= i; k++) v += (arr[k] - m) ** 2; return Math.sqrt(v / 200); };

  const fvgs = [], obs = [];
  let nearBF = false, nearBeF = false, nearBO = false, nearBeO = false;
  let pos = 0;
  const gapBull = new Float64Array(n), gapBear = new Float64Array(n);
  for (let i = 0; i < n; i++) { gapBull[i] = i >= 2 ? b[i][3] - b[i - 2][2] : NaN; gapBear[i] = i >= 2 ? b[i - 2][3] - b[i][2] : NaN; }

  for (let i = 0; i < n; i++) {
    const c = b[i][4], op = b[i][1], hh = b[i][2], ll = b[i][3], v = b[i][5];
    const hv = Number.isFinite(volSMA[i]) && v > volSMA[i] * minVolMult;
    // --- FVG / OB lifecycle (mitigation first, exactly as the script's loop) ---
    for (let k = fvgs.length - 1; k >= 0; k--) {
      const z = fvgs[k];
      if (z.bull ? ll < z.bot : hh > z.top) fvgs.splice(k, 1);
    }
    for (let k = obs.length - 1; k >= 0; k--) {
      const z = obs[k];
      if (z.bull ? ll < z.bot : hh > z.top) obs.splice(k, 1);
    }
    if (i >= 2 && Number.isFinite(sd200(i, gapBull)) && sd200(i, gapBull) > 0) {
      const gs = gapBull[i] / sd200(i, gapBull);
      if (ll > b[i - 2][2] && b[i - 1][2] > b[i - 2][2] && gs > fvgMinGap && hv) fvgs.push({ bull: true, bot: b[i - 2][2], top: ll });
    }
    if (i >= 2 && Number.isFinite(sd200(i, gapBear)) && sd200(i, gapBear) > 0) {
      const gs = gapBear[i] / sd200(i, gapBear);
      if (hh < b[i - 2][3] && b[i - 1][3] < b[i - 2][3] && gs > fvgMinGap && hv) fvgs.push({ bull: false, bot: hh, top: b[i - 2][3] });
    }
    if (i >= 4) {
      const cs = Math.abs(b[i - 1][4] - b[i - 1][1]), rng = b[i - 1][2] - b[i - 1][3];
      const bodyPct = rng > 0 ? cs / rng * 100 : 0;
      const obVol = volSMA[i - 1] > 0 && b[i - 1][5] > volSMA[i - 1] * obVolMult;
      const bear1 = b[i - 1][4] < b[i - 1][1], bull1 = b[i - 1][4] > b[i - 1][1];
      let revBull = false, revBear = false;
      for (let k = 0; k <= 2; k++) {
        const body = b[i - k][4] - b[i - k][1];
        if (body > 0 && body > (b[i - 1][1] - b[i - 1][4]) * 0.5) revBull = true;
        if (body < 0 && -body > (b[i - 1][4] - b[i - 1][1]) * 0.5) revBear = true;
      }
      if (bear1 && bodyPct > obMinBody && obVol && revBull) obs.push({ bull: true, bot: b[i - 1][3], top: b[i - 1][2] });
      if (bull1 && bodyPct > obMinBody && obVol && revBear) obs.push({ bull: false, bot: b[i - 1][3], top: b[i - 1][2] });
    }
    // --- proximity (the script's sticky var flags) ---
    for (const z of fvgs) { if (c >= z.bot * 0.995 && c <= z.top * 1.005) { if (z.bull) nearBF = true; else nearBeF = true; } }
    for (const z of obs) { if (c >= z.bot * 0.995 && c <= z.top * 1.005) { if (z.bull) nearBO = true; else nearBeO = true; } }
    const smBull = nearBF || nearBO, smBear = nearBeF || nearBeO;
    // --- confluence ---
    const bullTrend = c > e21[i] && e21[i] > e55[i] && e55[i] > e200[i];
    const bearTrend = c < e21[i] && e21[i] < e55[i] && e55[i] < e200[i];
    const sBull = bullTrend && c > e200[i], sBear = bearTrend && c < e200[i];
    const r = rsi[i];
    const rBull = Number.isFinite(r) && r > 50 && r < 70, rBear = Number.isFinite(r) && r < 50 && r > 30;
    const rOB = Number.isFinite(r) && r > 70, rOS = Number.isFinite(r) && r < 30;
    const mBull = macdLine[i] > signal[i] && hist[i] > 0, mBear = macdLine[i] < signal[i] && hist[i] < 0;
    const mInc = i >= 2 && hist[i] > hist[i - 1] && hist[i] > hist[i - 2];
    const mDec = i >= 2 && hist[i] < hist[i - 1] && hist[i] < hist[i - 2];
    const dIBull = diP[i] > diM[i], dIBear = diM[i] > diP[i];
    const diSBull = diP[i] > diM[i] && diP[i] > 25 && adx[i] > 20;
    const diSBear = diM[i] > diP[i] && diM[i] > 25 && adx[i] > 20;
    const vInc = i >= 2 && v > b[i - 1][5] && b[i - 1][5] > b[i - 2][5];
    const stBullX = Number.isFinite(stochK[i]) && Number.isFinite(stochD[i]) && Number.isFinite(stochK[i - 1]) && Number.isFinite(stochD[i - 1]) && stochK[i] > stochD[i] && stochK[i - 1] <= stochD[i - 1] && stochK[i] < 50;
    const stBearX = Number.isFinite(stochK[i]) && Number.isFinite(stochD[i]) && Number.isFinite(stochK[i - 1]) && Number.isFinite(stochD[i - 1]) && stochK[i] < stochD[i] && stochK[i - 1] >= stochD[i - 1] && stochK[i] > 50;
    const mfBull = Number.isFinite(mfi[i]) && mfi[i] > 50 && mfi[i] < 80;
    const mfBear = Number.isFinite(mfi[i]) && mfi[i] < 50 && mfi[i] > 20;
    const diXUp = i >= 1 && diP[i] > diM[i] && diP[i - 1] <= diM[i - 1];
    const diXDown = i >= 1 && diM[i] > diP[i] && diM[i - 1] <= diP[i - 1];
    let bc = 0, sc = 0;
    if (sBull) bc += 2; if (sBear) sc += 2;
    if (rBull && mBull && mInc) bc += 2;
    if (rBear && mBear && mDec) sc += 2;
    if (diSBull) bc += 2; if (diSBear) sc += 2;
    if (hv && vInc) { bc += 1; sc += 1; }
    if (smBull && hv) bc += 2;
    if (smBear && hv) sc += 2;
    if (stBullX) bc += 1; if (stBearX) sc += 1;
    if (mfBull) bc += 1; if (mfBear) sc += 1;
    const longC = bc >= minConf && (!reqTrend || sBull) && (!reqVol || hv) && (!reqSM || smBull) && (!reqDICross || diXUp || diSBull) &&
      rBull && mBull && dIBull && c > e21[i] && !rOB;
    const shortC = sc >= minConf && (!reqTrend || sBear) && (!reqVol || hv) && (!reqSM || smBear) && (!reqDICross || diXDown || diSBear) &&
      rBear && mBear && dIBear && c < e21[i] && !rOS;
    if (longC) pos = 1; else if (shortC) pos = 0;
    o[i] = pos;
  }
  return o;
}
