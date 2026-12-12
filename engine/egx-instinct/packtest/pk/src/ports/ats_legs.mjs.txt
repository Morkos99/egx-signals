// ats_legs.mjs — the four ats legs as standalone states, from the same code path as p_ats.mjs
// (his saved copy of "Advanced Trading System", pine_saved, item 81), so a leg key and the ats key can
// never disagree about what the leg is.
//   trend : close > EMA21 and EMA21 > EMA55 and EMA55 > EMA200
//   vol   : volume above the previous bar and that above the bar before it (3 rising bars)
//   fvg   : price inside a live bullish FVG (gap > 0.5 stdev200 and high volume), the script's sticky flag
//   ob    : price inside a live bullish order block (body > 60%, volume > 1.8x SMA20, reversal bar), same flag
// The stickiness is the script's own behaviour (var flags that never reset) and is ported as it is.
export function legs(b, Q = {}) {
  const n = b.length;
  const minVolMult = Q.minVolMult ?? 1.5, fvgMinGap = Q.fvgMinGap ?? 0.5, obMinBody = Q.obMinBody ?? 60, obVolMult = Q.obVolMult ?? 1.8;
  const ema = len => { const a = new Float64Array(n), k = 2 / (len + 1); let p = NaN; for (let i = 0; i < n; i++) { p = Number.isFinite(p) ? b[i][4] * k + p * (1 - k) : b[i][4]; a[i] = p; } return a; };
  const e21 = ema(21), e55 = ema(55), e200 = ema(200);
  const volSMA = new Float64Array(n);
  for (let i = 0; i < n; i++) { const k0 = Math.max(0, i - 19); let s = 0; for (let k = k0; k <= i; k++) s += b[k][5]; volSMA[i] = s / (i - k0 + 1); }
  const sd200 = arr => { const o = new Float64Array(n).fill(NaN);
    for (let i = 199; i < n; i++) { let m = 0; for (let k = i - 199; k <= i; k++) m += arr[k]; m /= 200; let v = 0; for (let k = i - 199; k <= i; k++) v += (arr[k] - m) ** 2; o[i] = Math.sqrt(v / 200); } return o; };
  const gapBull = new Float64Array(n), gapBear = new Float64Array(n);
  for (let i = 0; i < n; i++) { gapBull[i] = i >= 2 ? b[i][3] - b[i - 2][2] : NaN; gapBear[i] = i >= 2 ? b[i - 2][3] - b[i][2] : NaN; }
  const sdB = sd200(gapBull), sdS = sd200(gapBear);
  const T = new Int8Array(n), V = new Int8Array(n), F = new Int8Array(n), O = new Int8Array(n);
  const fvgs = [], obs = [];
  let nearBF = false, nearBO = false;
  for (let i = 0; i < n; i++) {
    const c = b[i][4], hh = b[i][2], ll = b[i][3], v = b[i][5];
    const hv = Number.isFinite(volSMA[i]) && v > volSMA[i] * minVolMult;
    for (let k = fvgs.length - 1; k >= 0; k--) { const z = fvgs[k]; if (z.bull ? ll < z.bot : hh > z.top) fvgs.splice(k, 1); }
    for (let k = obs.length - 1; k >= 0; k--) { const z = obs[k]; if (z.bull ? ll < z.bot : hh > z.top) obs.splice(k, 1); }
    if (i >= 2 && Number.isFinite(sdB[i]) && sdB[i] > 0) { const gs = gapBull[i] / sdB[i];
      if (ll > b[i - 2][2] && b[i - 1][2] > b[i - 2][2] && gs > fvgMinGap && hv) fvgs.push({ bull: true, bot: b[i - 2][2], top: ll }); }
    if (i >= 2 && Number.isFinite(sdS[i]) && sdS[i] > 0) { const gs = gapBear[i] / sdS[i];
      if (hh < b[i - 2][3] && b[i - 1][3] < b[i - 2][3] && gs > fvgMinGap && hv) fvgs.push({ bull: false, bot: hh, top: b[i - 2][3] }); }
    if (i >= 4) {
      const cs = Math.abs(b[i - 1][4] - b[i - 1][1]), rng = b[i - 1][2] - b[i - 1][3];
      const bodyPct = rng > 0 ? cs / rng * 100 : 0;
      const obVol = volSMA[i - 1] > 0 && b[i - 1][5] > volSMA[i - 1] * obVolMult;
      const bear1 = b[i - 1][4] < b[i - 1][1], bull1 = b[i - 1][4] > b[i - 1][1];
      let revBull = false, revBear = false;
      for (let k = 0; k <= 2; k++) { const body = b[i - k][4] - b[i - k][1];
        if (body > 0 && body > (b[i - 1][1] - b[i - 1][4]) * 0.5) revBull = true;
        if (body < 0 && -body > (b[i - 1][4] - b[i - 1][1]) * 0.5) revBear = true; }
      if (bear1 && bodyPct > obMinBody && obVol && revBull) obs.push({ bull: true, bot: b[i - 1][3], top: b[i - 1][2] });
      if (bull1 && bodyPct > obMinBody && obVol && revBear) obs.push({ bull: false, bot: b[i - 1][3], top: b[i - 1][2] });
    }
    for (const z of fvgs) if (z.bull && c >= z.bot * 0.995 && c <= z.top * 1.005) nearBF = true;
    for (const z of obs) if (z.bull && c >= z.bot * 0.995 && c <= z.top * 1.005) nearBO = true;
    T[i] = (c > e21[i] && e21[i] > e55[i] && e55[i] > e200[i]) ? 1 : 0;
    V[i] = (i >= 2 && v > b[i - 1][5] && b[i - 1][5] > b[i - 2][5]) ? 1 : 0;
    F[i] = nearBF ? 1 : 0;
    O[i] = nearBO ? 1 : 0;
  }
  return { trend: T, vol: V, fvg: F, ob: O };
}
