// #8 Range Filter + MA/ICH/RSI + Fib/Gann Ultimate Strategy by the owner - long/flat state.
// 8 buy conditions (min 5) and 8 exit conditions (min 3); identical to #7 except condition 6 is price vs Tenkan,
// not price vs Kijun. Fib/Gann levels in the file are display-only.
// Range Filter 100/4, EMA 7/30/50/200, RSI 14 (70/30), Ichimoku 9/26/52 displacement 26 (cloud = value 25 bars back).
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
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
  const PER = Q.rfPer ?? 100, M = Q.rfMult ?? 4, wper = PER * 2 - 1;
  const absd = new Array(n).fill(NaN); for (let i = 1; i < n; i++) absd[i] = Math.abs(c[i] - c[i - 1]);
  const smrng = ema(ema(absd, PER), wper).map(v => v * M);
  const ma1 = ema(c, 7), ma2 = ema(c, 30), ma3 = ema(c, 50), ma4 = ema(c, 200);
  const rsi = rsiOf(c, 14);
  const ten = new Array(n).fill(NaN), kij = new Array(n).fill(NaN), sb = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) { ten[i] = (lo(l, i, 9) + hi(h, i, 9)) / 2; kij[i] = (lo(l, i, 26) + hi(h, i, 26)) / 2; sb[i] = (lo(l, i, 52) + hi(h, i, 52)) / 2; }
  const disp = 26;
  let filt = NaN, prevFilt = NaN, up = 0, dn = 0, pos = 0;
  for (let i = 0; i < n; i++) {
    if (isNaN(smrng[i]) || isNaN(ma4[i]) || isNaN(rsi[i])) { o[i] = pos; continue; }
    filt = isNaN(filt) ? c[i] : (c[i] > filt ? (c[i] - smrng[i] < filt ? filt : c[i] - smrng[i]) : (c[i] + smrng[i] > filt ? filt : c[i] + smrng[i]));
    const pf = i >= 1 ? prevFilt : filt;
    up = filt > pf ? up + 1 : filt < pf ? 0 : up;
    dn = filt < pf ? dn + 1 : filt > pf ? 0 : dn;
    prevFilt = filt;
    const j = i - (disp - 1);
    let cloudTop = NaN, cloudBot = NaN;
    if (j >= 0) { const a = (ten[j] + kij[j]) / 2; cloudTop = Math.max(a, sb[j]); cloudBot = Math.min(a, sb[j]); }
    if (isNaN(cloudTop)) { o[i] = pos; continue; }
    const buy = [up > 0, c[i] > filt, ma1[i] > ma2[i], ma3[i] > ma4[i], ten[i] > kij[i], c[i] > ten[i], c[i] > cloudTop, rsi[i] < 70];
    const ex = [dn > 0, c[i] < filt, ma1[i] < ma2[i], ma3[i] < ma4[i], ten[i] < kij[i], c[i] < ten[i], c[i] < cloudBot, rsi[i] > 70];
    const nBuy = buy.filter(Boolean).length, nEx = ex.filter(Boolean).length;
    if (pos === 0 && buy.every(Boolean) && nBuy >= 5) pos = 1;
    else if (pos === 1 && nEx >= 3) pos = 0;
    o[i] = pos;
  }
  return o;
}
