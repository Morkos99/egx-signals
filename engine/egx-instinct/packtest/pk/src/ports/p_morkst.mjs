// #5 the owner System + RSI SuperTrend - port of the strategy's long/flat state.
// Entry: all 9 buy conditions true (min 5 required, all 9 enabled by default). Exit: >=3 of the 9 exit conditions.
// Components (file defaults): Range Filter 100/4, EMA 7/30/50/200, RSI 14 (70/30), Ichimoku 9/26/52 disp 26,
// RSI-adjusted SuperTrend factor 2 / ATR 20 / RSI 14 (divide by 100). Cloud uses the value 25 bars back (no look-ahead).
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const hl2 = b.map(x => (x[2] + x[3]) / 2);
  const hi = (arr, i, k) => { let m = -Infinity; for (let j = Math.max(0, i - k + 1); j <= i; j++) m = Math.max(m, arr[j]); return m; };
  const lo = (arr, i, k) => { let m = Infinity; for (let j = Math.max(0, i - k + 1); j <= i; j++) m = Math.min(m, arr[j]); return m; };
  const ema = (a, L) => { const r = new Array(a.length).fill(NaN), k = 2 / (L + 1); let e = NaN;
    for (let i = 0; i < a.length; i++) { if (isNaN(a[i])) continue; e = isNaN(e) ? a[i] : a[i] * k + e * (1 - k); r[i] = e; } return r; };
  const rma = (a, L) => { const r = new Array(a.length).fill(NaN); let p = NaN;
    for (let i = 0; i < a.length; i++) { if (isNaN(a[i])) continue; p = isNaN(p) ? a[i] : (p * (L - 1) + a[i]) / L; r[i] = p; } return r; };
  const rsiOf = (a, L) => { const g = new Array(a.length).fill(NaN), d = new Array(a.length).fill(NaN);
    for (let i = 1; i < a.length; i++) { const x = a[i] - a[i - 1]; g[i] = x > 0 ? x : 0; d[i] = x < 0 ? -x : 0; }
    const ag = rma(g, L), al = rma(d, L), out = new Array(a.length).fill(NaN);
    for (let i = 0; i < a.length; i++) if (!isNaN(ag[i]) && !isNaN(al[i])) out[i] = al[i] === 0 ? 100 : 100 - 100 / (1 + ag[i] / al[i]);
    return out; };
  // Range Filter
  const PER = Q.rfPer ?? 100, M = Q.rfMult ?? 4, wper = PER * 2 - 1;
  const absd = new Array(n).fill(NaN); for (let i = 1; i < n; i++) absd[i] = Math.abs(c[i] - c[i - 1]);
  const smrng = ema(ema(absd, PER), wper).map(v => v * M);
  // MAs, RSI, Ichimoku
  const ma1 = ema(c, 7), ma2 = ema(c, 30), ma3 = ema(c, 50), ma4 = ema(c, 200);
  const rsi = rsiOf(c, 14);
  const ten = new Array(n).fill(NaN), kij = new Array(n).fill(NaN), sb = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) { ten[i] = (lo(l, i, 9) + hi(h, i, 9)) / 2; kij[i] = (lo(l, i, 26) + hi(h, i, 26)) / 2; sb[i] = (lo(l, i, 52) + hi(h, i, 52)) / 2; }
  const disp = 26;
  // RSI-adjusted supertrend
  const ATRL = 20, FCT = 2;
  const atr = new Array(n).fill(NaN);
  { let s = 0, p = NaN;
    for (let i = 1; i < n; i++) { const tr = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
      if (i <= ATRL) { s += tr; if (i === ATRL) { p = s / ATRL; atr[i] = p; } } else { p = (p * (ATRL - 1) + tr) / ATRL; atr[i] = p; } } }
  const rsiSt = rsiOf(c, 14);
  let filt = NaN, prevFilt = NaN, up = 0, dn = 0;
  let pU = NaN, pL = NaN, pU2 = NaN, pL2 = NaN, pSuper = NaN, pSuper2 = NaN, dir2 = 1;
  let pos = 0;
  for (let i = 0; i < n; i++) {
    if (isNaN(smrng[i]) || isNaN(ma4[i]) || isNaN(rsi[i]) || isNaN(atr[i]) || isNaN(rsiSt[i])) { o[i] = 0; continue; }
    filt = isNaN(filt) ? c[i] : (c[i] > filt ? (c[i] - smrng[i] < filt ? filt : c[i] - smrng[i]) : (c[i] + smrng[i] > filt ? filt : c[i] + smrng[i]));
    const pf = i >= 1 ? prevFilt : filt;
    up = filt > pf ? up + 1 : filt < pf ? 0 : up;
    dn = filt < pf ? dn + 1 : filt > pf ? 0 : dn;
    prevFilt = filt;
    const aRsi = Math.abs(rsiSt[i] - 50) / 100;
    let u = hl2[i] + FCT * atr[i], lo2 = hl2[i] - FCT * atr[i];
    const pU_ = pU, pL_ = pL, pU2_ = pU2, pL2_ = pL2;
    u = (!isNaN(pU_) && !(u < pU_ || c[i - 1] > pU_)) ? pU_ : u;
    lo2 = (!isNaN(pL_) && !(lo2 > pL_ || c[i - 1] < pL_)) ? pL_ : lo2;
    let u2 = hl2[i] + FCT * atr[i], l2 = hl2[i] - FCT * atr[i];
    u2 = u2 * (1 + aRsi); l2 = l2 * (1 - aRsi);
    u2 = (!isNaN(pU2_) && !(u2 < pU2_ || c[i - 1] > pU2_)) ? pU2_ : u2;
    l2 = (!isNaN(pL2_) && !(l2 > pL2_ || c[i - 1] < pL2_)) ? pL2_ : l2;
    let d1, d2;
    if (isNaN(pSuper)) { d1 = 1; d2 = 1; }
    else {
      d1 = (pSuper === pU_) ? (c[i] > u ? -1 : 1) : (c[i] < lo2 ? 1 : -1);
      d2 = (pSuper2 === pU2_) ? (c[i] > u2 ? -1 : 1) : (c[i] < l2 ? 1 : -1);
    }
    const superdir = d1 === -1 ? lo2 : u, superdir2 = d2 === -1 ? l2 : u2;
    pU = u; pL = lo2; pU2 = u2; pL2 = l2; pSuper = superdir; pSuper2 = superdir2; dir2 = d2;
    // cloud (value 25 bars back)
    const j = i - (disp - 1);
    let cloudTop = NaN, cloudBot = NaN;
    if (j >= 0) { const a = (ten[j] + kij[j]) / 2; cloudTop = Math.max(a, sb[j]); cloudBot = Math.min(a, sb[j]); }
    if (isNaN(cloudTop)) { o[i] = pos; continue; }
    const buy = [up > 0, c[i] > filt, ma1[i] > ma2[i], ma3[i] > ma4[i], ten[i] > kij[i], c[i] > kij[i], c[i] > cloudTop, rsi[i] < 70, dir2 < 0];
    const ex = [dn > 0, c[i] < filt, ma1[i] < ma2[i], ma3[i] < ma4[i], ten[i] < kij[i], c[i] < kij[i], c[i] < cloudBot, rsi[i] > 70, dir2 > 0];
    const nBuy = buy.filter(Boolean).length, nEx = ex.filter(Boolean).length;
    if (pos === 0 && buy.every(Boolean) && nBuy >= 5) pos = 1;
    else if (pos === 1 && nEx >= 3) pos = 0;
    o[i] = pos;
  }
  return o;
}