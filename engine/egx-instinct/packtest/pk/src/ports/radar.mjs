// EGX Wave Radar v4 _ Modes: port of the user's saved configuration (read from his TradingView 2026-11-28).
// Preset Custom, system "Pillars", calc "Enhanced", ALL pillars: Trend, Momentum, Structure (enter >= 60, exit < 40).
// Entry guards master OFF, liquidity filter ON, exits ON: 1 (pillars, all selected fall) and 8 (score collapse < 30).
// Entry and exit fill at the NEXT bar open (same as the Pine trade simulation). Backtest from 2022-01-01, no costs.
                                                                    
                  
const NA = NaN;
const isn = (x        ) => x !== x;
const nz = (x        , d = 0) => (isn(x) ? d : x);
const clamp = (x        , lo        , hi        ) => Math.max(lo, Math.min(hi, x));

function ema(src   , n        )    { const o = new Array(src.length).fill(NA); const a = 2 / (n + 1); let p = NA;
  for (let i = 0; i < src.length; i++) { const v = src[i]; if (isn(v)) { o[i] = p; continue; } p = isn(p) ? v : a * v + (1 - a) * p; o[i] = p; } return o; }
function sma(src   , n        )    { const o = new Array(src.length).fill(NA); let s = 0, c = 0;
  for (let i = 0; i < src.length; i++) { if (!isn(src[i])) { s += src[i]; c++; } if (i >= n && !isn(src[i - n])) { s -= src[i - n]; c--; }
    o[i] = i >= n - 1 && c === n ? s / n : NA; } return o; }
function rma(src   , n        )    { const o = new Array(src.length).fill(NA); const a = 1 / n; let p = NA;
  for (let i = 0; i < src.length; i++) { const v = src[i]; if (isn(v)) { o[i] = NA; continue; }
    if (isn(p)) { let ok = i >= n - 1, s = 0; if (ok) for (let j = i - n + 1; j <= i; j++) { if (isn(src[j])) { ok = false; break; } s += src[j]; } if (ok) { p = s / n; } }
    else p = a * v + (1 - a) * p; o[i] = p; } return o; }
function hi(src   , n        )    { const o = new Array(src.length).fill(NA); for (let i = n - 1; i < src.length; i++) { let m = -Infinity; for (let j = i - n + 1; j <= i; j++) m = Math.max(m, src[j]); o[i] = m; } return o; }
function lo(src   , n        )    { const o = new Array(src.length).fill(NA); for (let i = n - 1; i < src.length; i++) { let m = Infinity; for (let j = i - n + 1; j <= i; j++) m = Math.min(m, src[j]); o[i] = m; } return o; }
function sum(src   , n        )    { const o = new Array(src.length).fill(NA); for (let i = n - 1; i < src.length; i++) { let s = 0; for (let j = i - n + 1; j <= i; j++) s += src[j]; o[i] = s; } return o; }

                        
                                                                                                                                                                      
                                                                                                                                                           
  
                                                                                                                                                                                                                                            
                                                                                                                                                                

export const PRESETS                                                                                                                                                                                                                                                             = (() => {
  const has = (l        , k        ) => l.split(',').includes(String(k));
  const names = ['1 Early Scout', '2 Early Plus', '3 Early Plus Strong', '4 Early Full', 'S1 Swing Structure', 'S2 Swing Volume', 'S3 Swing Patient', 'I1 Invest Trend', 'I2 Invest Leaders', 'I3 Invest Accumulation', 'F1 Fast Early', 'F2 Fast Trend', 'F3 Fast Volume', 'G1 Early Plus + Gradual', 'G2 Early Scout + Gradual'];
  const sw = (k        , m                        , d        ) => (k in m ? m[k] : d);
  return names.map((name, j) => { const k = j + 1; return { id: k, name,
    T: has('1,2,3,4,5,6,7,8,9,12,13,14,15', k), M: has('1,2,3,4,5,6,7,11,12,13,14,15', k), V: has('2,3,4,6,7,10,11,13,14', k), Vl: has('4', k), S: has('5,7,8', k), PA: has('11,12,13', k), Mt: has('8,9,10', k), Rs: has('9,10', k),
    be: sw(k, { 1: 50, 4: 58, 10: 52, 11: 52, 15: 50 }, 55), bx: sw(k, { 1: 35, 7: 36, 8: 35, 9: 35, 10: 35, 15: 35 }, 38),
    logic: ({ 2: 'N', 4: 'B1', 7: 'B1', 10: 'N', 11: 'N', 13: 'N', 14: 'N' }                          )[k] || 'ALL', n: k === 13 ? 3 : 2,
    ext: sw(k, { 1: 4, 5: 4, 7: 4, 8: 4.5, 9: 4.5, 10: 4, 11: 3, 12: 3, 13: 3, 15: 4 }, 3.5), cd: sw(k, { 5: 3, 6: 3, 7: 3, 8: 5, 9: 5, 10: 5, 11: 1 }, 2),
    confN: sw(k, { 5: 3, 6: 3, 7: 4, 8: 5, 9: 5, 10: 4, 11: 1, 12: 1 }, 2), mult: sw(k, { 5: 3, 6: 3, 7: 3.5, 8: 4, 9: 4.5, 10: 4, 11: 2, 12: 2 }, 2.5), scale: k === 14 || k === 15 }; });
})();

                                                                                                                                                                             
export const RS = { liq: true, shade: true, rej: true, enter: 60, exit: 40, scoreX: 30, pT: true, pM: true, pS: true, preset: 0 };
export function setRS(x      ) { RS.liq = x.liq; RS.shade = x.shade; RS.rej = x.rej; RS.enter = x.enter ?? 60; RS.exit = x.exit ?? 40; RS.scoreX = x.scoreX ?? 30; RS.pT = x.pT ?? true; RS.pM = x.pM ?? true; RS.pS = x.pS ?? true; RS.preset = x.preset ?? 0; if (!RS.pT && !RS.pM && !RS.pS) RS.pT = true; }
let _rc                                                                 = null;
export function radar(bars        , from = '2022-01-01')           {
    const key = JSON.stringify(RS);
    if (_rc && _rc.bars === bars && _rc.from === from && _rc.key === key) return _rc.out;
    const out = radarRaw(bars, from); _rc = { bars, from, key, out }; return out;
}
function radarRaw(bars        , from = '2022-01-01')           {
  const N = bars.length; const O = bars.map(b => b[1]), H = bars.map(b => b[2]), L = bars.map(b => b[3]), C = bars.map(b => b[4]), V = bars.map(b => b[5]);
  const prev = (a   , k        ) => a.map((_, i) => (i - k >= 0 ? a[i - k] : NA));
  const tr = bars.map((_, i) => (i === 0 ? H[i] - L[i] : Math.max(H[i] - L[i], Math.abs(H[i] - C[i - 1]), Math.abs(L[i] - C[i - 1]))));
  const atr = rma(tr, 14);
  const e10 = ema(C, 10), e20 = ema(C, 20), e50 = ema(C, 50), e200 = ema(C, 200);
  // DMI / ADX (14,14)
  const up = bars.map((_, i) => (i === 0 ? NA : H[i] - H[i - 1])), dn = bars.map((_, i) => (i === 0 ? NA : -(L[i] - L[i - 1])));
  const pdm = up.map((u, i) => (isn(u) ? NA : (u > dn[i] && u > 0 ? u : 0))), mdm = up.map((u, i) => (isn(u) ? NA : (dn[i] > u && dn[i] > 0 ? dn[i] : 0)));
  const trR = rma(tr, 14); const pR = rma(pdm, 14), mR = rma(mdm, 14);
  const diP = trR.map((t, i) => 100 * pR[i] / t), diM = trR.map((t, i) => 100 * mR[i] / t);
  const dx = diP.map((p, i) => { const s = p + diM[i]; return Math.abs(p - diM[i]) / (s === 0 ? 1 : s); });
  const adx = rma(dx, 14).map(x => x * 100);
  // RSI
  const chg = C.map((c, i) => (i === 0 ? NA : c - C[i - 1]));
  const gain = chg.map(x => (isn(x) ? NA : Math.max(x, 0))), loss = chg.map(x => (isn(x) ? NA : Math.max(-x, 0)));
  const ug = rma(gain, 14), dl = rma(loss, 14);
  const rsi = ug.map((u, i) => (isn(u) || isn(dl[i]) ? NA : dl[i] === 0 ? 100 : u === 0 ? 0 : 100 - 100 / (1 + u / dl[i])));
  // MACD histogram
  const e26x = ema(C, 26); const mac = ema(C, 12).map((x, i) => x - e26x[i]);
  const e26 = ema(C, 26), e12 = ema(C, 12); const macd = e12.map((x, i) => x - e26[i]); const sigl = ema(macd, 9); const hist = macd.map((x, i) => x - sigl[i]);
  void mac;
  // MFI
  const hlc3 = bars.map((_, i) => (H[i] + L[i] + C[i]) / 3);
  const upA = hlc3.map((s, i) => (i === 0 ? NA : V[i] * (s - hlc3[i - 1] <= 0 ? 0 : s))), dnA = hlc3.map((s, i) => (i === 0 ? NA : V[i] * (s - hlc3[i - 1] >= 0 ? 0 : s)));
  const upS = sum(upA.map(x => nz(x)), 14), dnS = sum(dnA.map(x => nz(x)), 14);
  const mfi = upS.map((u, i) => (isn(u) ? NA : dnS[i] === 0 ? 100 : 100 - 100 / (1 + u / dnS[i])));
  // Stoch RSI K
  const rHi = hi(rsi.map(x => nz(x, NA)), 14), rLo = lo(rsi.map(x => nz(x, NA)), 14);
  const stK = rsi.map((r, i) => (isn(r) || isn(rHi[i]) ? NA : rHi[i] === rLo[i] ? 0 : 100 * (r - rLo[i]) / (rHi[i] - rLo[i])));
  const srK = sma(stK, 3);
  // Supertrend (3, 10)
  const atr10 = rma(tr, 10); const stLine = new Array(N).fill(NA), stDir = new Array(N).fill(NA);
  { let pu = NA, pl = NA, pst = NA, pd = 1;
    for (let i = 0; i < N; i++) { const m = (H[i] + L[i]) / 2; const a = atr10[i]; if (isn(a)) continue;
      const u0 = m + 3 * a, l0 = m - 3 * a; let ub = u0, lb = l0;
      if (!isn(pl)) lb = l0 > pl || C[i - 1] < pl ? l0 : pl; if (!isn(pu)) ub = u0 < pu || C[i - 1] > pu ? u0 : pu;
      let d        ; if (isn(pst)) d = 1; else if (pst === pu) d = C[i] > ub ? -1 : 1; else d = C[i] < lb ? 1 : -1;
      pst = d === -1 ? lb : ub; stLine[i] = pst; stDir[i] = d; pu = ub; pl = lb; pd = d; } void pd; }
  // pivots (5,5)
  const ph1 = new Array(N).fill(NA), ph2 = new Array(N).fill(NA), pl1 = new Array(N).fill(NA), pl2 = new Array(N).fill(NA), plBar = new Array(N).fill(NA);
  { let a1 = NA, a2 = NA, b1 = NA, b2 = NA, pb = NA;
    for (let i = 0; i < N; i++) { const c = i - 5;
      if (c >= 5) { let isH = true, isL = true; for (let j = 1; j <= 5; j++) { if (!(H[c] > H[c - j])) isH = false; if (!(H[c] >= H[c + j])) isH = false; if (!(L[c] < L[c - j])) isL = false; if (!(L[c] <= L[c + j])) isL = false; }
        if (isH) { a2 = a1; a1 = H[c]; } if (isL) { b2 = b1; b1 = L[c]; pb = c; } }
      ph1[i] = a1; ph2[i] = a2; pl1[i] = b1; pl2[i] = b2; plBar[i] = pb; } }
  const hi20 = hi(H, 20), lo20 = lo(L, 20), rngHi = hi(H, 50), rngLo = lo(L, 50);
  const aboveF = C.map((c, i) => (isn(e20[i]) ? NA : c > e20[i] ? 1 : 0)); const pers = sum(aboveF.map(x => nz(x)), 20);
  const upF = C.map((c, i) => (i === 0 ? 0 : c > C[i - 1] ? 1 : 0)); const upN = sum(upF, 10);
  // valTraded / zero volume
  const valTr = sma(C.map((c, i) => c * V[i]), 20); const zeroN = sum(V.map(v => (v === 0 ? 1 : 0)), 20);
  const avgV = sma(V, 20); const rvolA = V.map((v, i) => (i > 0 && !isn(avgV[i - 1]) && avgV[i - 1] > 0 ? v / avgV[i - 1] : 0));
  const basis = sma(C, 20); const bbw = C.map((_, i) => { if (i < 19 || isn(basis[i])) return NA; let s = 0; for (let j = i - 19; j <= i; j++) s += (C[j] - basis[i]) ** 2; return basis[i] > 0 ? 4 * Math.sqrt(s / 20) / basis[i] : 0; });
  const bbwPR = bbw.map((x, i) => { if (i < 120 || isn(x)) return NA; let c = 0; for (let j = i - 120; j < i; j++) if (!isn(bbw[j]) && bbw[j] <= x) c++; return c / 120 * 100; });
  const sqzA = bbwPR.map(x => !isn(x) && x <= 20); const momA = new Array(N).fill(NA); const entryLine = new Array(N).fill(NA);
  const sV = new Array(N).fill(NA), sVl = new Array(N).fill(NA), sPA = new Array(N).fill(NA), sMt = new Array(N).fill(NA), sRs = new Array(N).fill(NA); const pilPassN = new Array(N).fill(0);
  const rvol3 = sma(rvolA, 3), vol10b = sma(V, 10), vol60b = sma(V, 60);
  const upV = bars.map((_, i) => (C[i] >= O[i] ? V[i] : 0)), dnV = bars.map((_, i) => (C[i] < O[i] ? V[i] : 0)); const upV10 = sum(upV, 10), dnV10 = sum(dnV, 10), upV20 = sum(upV, 20), dnV20 = sum(dnV, 20);
  const clvV = bars.map((_, i) => ((H[i] - L[i] > 0 ? (C[i] - L[i]) / (H[i] - L[i]) : 0.5) * 2 - 1) * V[i]); const vs5 = sum(V, 5), cs5 = sum(clvV, 5), vs20 = sum(V, 20), cs20 = sum(clvV, 20);
  const flow5 = vs5.map((v, i) => (v > 0 ? cs5[i] / v : 0)), cmf20 = vs20.map((v, i) => (v > 0 ? cs20[i] / v : 0));
  const obv = new Array(N).fill(0); for (let i = 1; i < N; i++) obv[i] = obv[i - 1] + (C[i] > C[i - 1] ? V[i] : C[i] < C[i - 1] ? -V[i] : 0); const obvE = ema(obv, 20);
  const atr5 = rma(tr, 5), atr20 = rma(tr, 20);
  const dev20 = C.map((_, i) => { if (i < 19) return NA; let q = 0; for (let j = i - 19; j <= i; j++) q += (C[j] - basis[i]) ** 2; return Math.sqrt(q / 20); });
  const sqzK = C.map((_, i) => !isn(dev20[i]) && !isn(atr[i]) && basis[i] + 2 * dev20[i] < e20[i] + 1.5 * atr[i] && basis[i] - 2 * dev20[i] > e20[i] - 1.5 * atr[i]);
  const sqzKrec = sum(sqzK.map(x => (x ? 1 : 0)), 10).map(x => nz(x, 0)); const sqzR = sum(bbwPR.map(x => (!isn(x) && x <= 20 ? 1 : 0)), 10).map(x => nz(x, 0));
  const eH = ema(C, 100), eH2 = ema(C, 250); const chgH = C.map((c, i) => (i === 0 ? NA : c - C[i - 1])); const ugH = rma(chgH.map(x => (isn(x) ? NA : Math.max(x, 0))), 70), dlH = rma(chgH.map(x => (isn(x) ? NA : Math.max(-x, 0))), 70);
  const rsiH = ugH.map((u, i) => (isn(u) || isn(dlH[i]) ? NA : dlH[i] === 0 ? 100 : u === 0 ? 0 : 100 - 100 / (1 + u / dlH[i])));
  const perf60 = C.map((c, i) => (i >= 60 && C[i - 60] > 0 ? (c / C[i - 60] - 1) * 100 : 0));
  const sT = new Array(N).fill(NA), sM = new Array(N).fill(NA), sS = new Array(N).fill(NA), comp = new Array(N).fill(NA);
  const pilOK = new Array(N).fill(false), pilHold = new Array(N).fill(false), liq = new Array(N).fill(false);
  for (let i = 0; i < N; i++) {
    const a = atr[i]; if (isn(a) || isn(e200[i]) || isn(adx[i]) || i < 60) continue;
    // TREND: align (classic), % above EMA20, supertrend, DI
    const align = (C[i] > e20[i] ? 15 : 0) + (e20[i] > e50[i] ? 15 : 0) + (C[i] > e50[i] ? 10 : 0) + (e50[i] > e200[i] ? 10 : 0);
    const slope = (e20[i] > e20[i - 3] ? 10 : 0) + (e50[i] > e50[i - 3] ? 10 : 0);
    const adxPts = diP[i] > diM[i] ? Math.min(nz(adx[i]), 40) / 40 * 30 : 0;
    const sTc = align + slope + adxPts;
    const persSc = pers[i] / 20 * 100;
    const stSc = stDir[i] < 0 ? clamp(50 + (C[i] - nz(stLine[i])) / a * 10, 50, 100) : 0;
    const diSc = clamp(50 + (diP[i] - diM[i]) * 2.5, 0, 100);
    sT[i] = (sTc + persSc + stSc + diSc) / 4;
    // MOMENTUM: RSI, ROC, accel, persistence, MACD, MFI, StochRSI
    const rsiSc = clamp((nz(rsi[i], 50) - 30) / 40 * 100, 0, 100);
    const rocN = clamp((C[i] - C[i - 10]) / (a * 3.16) * 100, -100, 100); const rocSc = (rocN + 100) / 2;
    const rocA = (C[i] - C[i - 10]) / a; const rocA5 = (isn(atr[i - 5]) ? 0 : (C[i - 5] - C[i - 15]) / atr[i - 5]);
    const accSc = clamp(50 + (rocA - rocA5) * 25, 0, 100);
    const upSc = upN[i] / 10 * 100;
    const histN = clamp(nz(hist[i]) / a * 200, -100, 100); const macSc = (histN + 100) / 2;
    const mfiSc = clamp((nz(mfi[i], 50) - 30) / 40 * 100, 0, 100);
    const srSc = clamp(nz(srK[i], 50), 0, 100);
    momA[i] = (clamp((nz(rsi[i], 50) - 50) * 2.5, -100, 100) + histN + rocN) / 3;
    sM[i] = (rsiSc + rocSc + accSc + upSc + macSc + mfiSc + srSc) / 7;
    // STRUCTURE: HH/HL, range position, swing distance, fib depth, wave age
    const hlSc = (ph1[i] > ph2[i] ? 50 : 0) + (pl1[i] > pl2[i] ? 50 : 0);
    const rgSc = rngHi[i] > rngLo[i] ? (C[i] - rngLo[i]) / (rngHi[i] - rngLo[i]) * 100 : 50;
    const swSc = !isn(pl1[i]) ? (C[i] > pl1[i] ? clamp((C[i] - pl1[i]) / a / 4 * 100, 0, 100) : 0) : 0;
    let fibSc = 50; if (!isn(ph1[i]) && !isn(pl1[i]) && ph1[i] > pl1[i]) { const d = (ph1[i] - C[i]) / (ph1[i] - pl1[i]); fibSc = (C[i] >= ph1[i] || d <= 0.382) ? 100 : d <= 0.618 ? 60 : 20; }
    const age = isn(plBar[i]) ? 999 : i - plBar[i]; const ageSc = clamp(100 - (age - 10) / 50 * 100, 0, 100);
    sS[i] = (hlSc + rgSc + swSc + fibSc + ageSc) / 5;
    // ---- extra pillars (Pine defaults for the toggles, Enhanced calc): Volume, Volatility, Price Action, Higher-TF proxy, Relative Strength
    { const rvS3 = nz(rvol3[i], 0); const rvSc = clamp((rvS3 - 0.5) / 3.5 * 100, 0, 100);
      const u10 = upV10[i], d10 = dnV10[i], u20 = upV20[i], d20 = dnV20[i]; const ud10 = u10 + d10 > 0 ? u10 / (u10 + d10) : 0.5, ud20 = u20 + d20 > 0 ? u20 / (u20 + d20) : 0.5;
      const udSc = clamp(((ud10 + ud20) / 2 - 0.3) / 0.4 * 100, 0, 100); const vtSc = nz(vol60b[i], 0) > 0 ? clamp((vol10b[i] / vol60b[i] - 0.6) / 1.0 * 100, 0, 100) : 50;
      const flowScore = (clamp(flow5[i], -1, 1) + 1) * 50, cmfScore = (clamp(cmf20[i], -0.5, 0.5) + 0.5) * 100, obvScore = obv[i] > obvE[i] ? 100 : 0; const flSc = (0.25 * flowScore + 0.20 * cmfScore + 0.15 * obvScore) / 0.60;
      sV[i] = (rvSc + udSc + vtSc + flSc) / 4;
      const kSc = nz(bbwPR[i], 0) > 90 ? 30 : (sqzKrec[i] > 0 && !sqzK[i]) ? 90 : sqzK[i] ? 70 : 45;
      const dirSc = bbw[i] > nz(bbw[i - 3], 1e9) ? ((C[i] > basis[i] && C[i] > C[i - 3]) ? 85 : 15) : 50;
      const arSc = nz(atr20[i], 0) > 0 ? clamp((1.2 - atr5[i] / atr20[i]) / 0.6 * 100, 0, 100) : 50;
      const sqzC = nz(bbwPR[i], 100) <= 20; const bbwUp = bbw[i] > nz(bbw[i - 1], 1e9); const sqzRecC = sqzR[i] > 0;
      const bbSc = nz(bbwPR[i], 0) > 90 ? 30 : (sqzRecC && bbwUp) ? 90 : sqzC ? 70 : bbwUp ? 60 : 45;
      sVl[i] = (kSc + dirSc + arSc + bbSc) / 4;
      const rng = H[i] - L[i]; const clvA = (k        ) => (H[k] - L[k] > 0 ? (C[k] - L[k]) / (H[k] - L[k]) : 0.5);
      const body = (k        ) => (H[k] - L[k] > 0 && C[k] > O[k] ? Math.abs(C[k] - O[k]) / (H[k] - L[k]) : 0);
      const paClv = (clvA(i) + clvA(i - 1) + clvA(i - 2)) / 3 * 100, paBody = (body(i) + body(i - 1) + body(i - 2)) / 3 * 100;
      const paSeq = ((C[i] > C[i - 1] ? 1 : 0) + (C[i - 1] > C[i - 2] ? 1 : 0) + (C[i - 2] > C[i - 3] ? 1 : 0)) / 3 * 100;
      const insideP = H[i - 1] <= H[i - 2] && L[i - 1] >= L[i - 2]; const paIn = insideP && C[i] > H[i - 1] ? 100 : insideP ? 60 : 45;
      const gapPc = C[i - 1] > 0 ? (O[i] / C[i - 1] - 1) * 100 : 0; const paGap = clamp(50 + gapPc * 10, 0, 100); void rng;
      sPA[i] = (paClv + paBody + paSeq + paIn + paGap) / 5;
      const mtEma = clamp(50 + (C[i] - eH[i]) / a * 6, 0, 100); const mtTr = (eH[i] > eH2[i] ? 40 : 0) + (eH[i] > nz(eH[i - 5], 1e9) ? 30 : 0) + (eH2[i] > nz(eH2[i - 5], 1e9) ? 30 : 0);
      const mtRsi = clamp((nz(rsiH[i], 50) - 40) / 25 * 100, 0, 100); sMt[i] = (mtEma + mtTr + mtRsi) / 3;
      const hiY = Math.max(...H.slice(Math.max(0, i - 249), i + 1)); const rsHighSc = hiY > 0 ? clamp(100 - (hiY - C[i]) / hiY * 100 * 5, 0, 100) : 0;
      let cnt = 0, tot = 0; for (let j = Math.max(60, i - 250); j < i; j++) { tot++; if (perf60[j] <= perf60[i]) cnt++; } const rsPct = tot > 0 ? cnt / tot * 100 : 50; sRs[i] = (rsHighSc + rsPct) / 2; }
    { const w = (on         , x        , sc        ) => ({ on, x, sc });
      const P = RS.preset ? PRESETS[RS.preset - 1] : null; const arr = [
        P ? [P.T, P.be, P.bx, sT[i], 30] : [RS.pT, RS.enter, RS.exit, sT[i], 30], P ? [P.M, P.be, P.bx, sM[i], 25] : [RS.pM, RS.enter, RS.exit, sM[i], 25],
        P ? [P.V, P.be - 5, P.bx - 5, sV[i], 25] : [false, 0, 0, sV[i], 25], P ? [P.Vl, P.be, P.bx, sVl[i], 10] : [false, 0, 0, sVl[i], 10], P ? [P.S, P.be - 5, P.bx, sS[i], 20] : [RS.pS, RS.enter, RS.exit, sS[i], 20],
        P ? [P.PA, P.be - 5, P.bx, sPA[i], 10] : [false, 0, 0, sPA[i], 10], P ? [P.Mt, P.be - 5, P.bx, sMt[i], 10] : [false, 0, 0, sMt[i], 10], P ? [P.Rs, P.be - 5, P.bx, sRs[i], 10] : [false, 0, 0, sRs[i], 10] ]                                               ;
      void w; let en = 0, pass = 0, passX = 0, ws = 0, wt = 0;
      for (const [on, mn, x, sc, wg] of arr) if (on) { en++; if (sc >= mn) pass++; if (sc >= Math.min(x, mn)) passX++; ws += wg; wt += wg * sc; }
      comp[i] = ws > 0 ? wt / ws : NA; pilPassN[i] = pass;
      const lg = P ? P.logic : 'ALL';
      pilOK[i] = en > 0 && (lg === 'ALL' ? pass === en : lg === 'B1' ? pass >= Math.max(1, en - 1) : pass >= Math.min(P ? P.n : 2, en));
      pilHold[i] = en > 0 && passX >= 1; }
    liq[i] = !RS.liq || (valTr[i] >= 1000000 && zeroN[i] <= 3);
  }
  // state machine (Pine st: 1 Dormant, 2 Early wave, 3 Trend, 4 Pullback, 5 Extended, 6 Weakening, 7 Sideways, 8 Breakdown). Custom-mode defaults.
  const weakN = new Array(N).fill(0);
  const st = new Array(N).fill(0);
  { const vol10 = sma(V, 10), vol60 = sma(V, 60), vol5 = sma(V, 5), vol3 = sma(V, 3), vol20 = sma(V, 20);
    const volRatio = V.map((_, i) => (!isn(vol60[i]) && vol60[i] > 0 ? vol10[i] / vol60[i] : 1));
    const dormFlag = volRatio.map((x, i) => (i > 0 && volRatio[i - 1] < 0.80 ? 1 : 0)); const dormN = sum(dormFlag, 30);
    const brkHigh = new Array(N).fill(NA); const hiB = hi(H, 10);
    for (let i = 0; i < N; i++) brkHigh[i] = i > 0 ? hiB[i - 1] : NA;
    const lowSw = lo(L, 10), hi10c = hi(C, 10), recentHigh = hi(H, 15);
    let sinceIgn = 999, ignLow = NA, ignClose = NA; const upFlag = new Array(N).fill(0); const pbZoneA = new Array(N).fill(false);
    for (let i = 0; i < N; i++) {
      const a = atr[i]; if (isn(a) || isn(e50[i]) || i < 61 || isn(comp[i])) { continue; }
      const rng = H[i] - L[i]; const clv = rng > 0 ? (C[i] - L[i]) / rng : 0.5; const bull = C[i] > O[i];
      const ext = a > 0 ? (C[i] - e20[i]) / a : 0;
      const dormOK = nz(dormN[i], 0) >= 6;
      const ignRaw = rvolA[i] >= 2.0 && bull && clv >= 0.60 && !isn(brkHigh[i]) && C[i] > brkHigh[i] && rng >= 0.8 * a && dormOK;
      const ignEv = ignRaw && ext <= 4.0 && comp[i] >= 45 && liq[i];
      if (ignEv) { sinceIgn = 0; ignLow = L[i]; ignClose = C[i]; } else if (sinceIgn < 999) sinceIgn++;
      const extIgn = a > 0 && !isn(ignClose) ? (C[i] - ignClose) / a : 0;
      const inWave = sinceIgn <= 25; const trendUp = e20[i] > e50[i] && C[i] > e50[i];
      const earlyWave = sinceIgn <= 5 && !isn(ignLow) && C[i] > ignLow && extIgn <= 2.0;
      const trendOK = ((trendUp && adx[i] >= 18) || inWave) && C[i] > e20[i] && momA[i] > 0;
      upFlag[i] = (trendUp || inWave) ? 1 : 0;
      let wasUp = false; for (let j = Math.max(0, i - 24); j <= i; j++) if (upFlag[j]) { wasUp = true; break; }
      const lowPrev = i > 0 ? lowSw[i - 1] : NA;
      const breakdown = wasUp && ((C[i] < e50[i] && C[i] < e20[i]) || C[i] < lowPrev);
      const h0 = hist[i], h1 = hist[i - 1], h2 = hist[i - 2];
      const macdFall = h0 < h1 && h1 < h2;
      const clvPos = clv;
      const fMom = momA[i] < momA[i - 3] && macdFall, fAdx = adx[i] < adx[i - 3] && adx[i - 3] >= 18;
      const fVol = C[i] > e20[i] && vol5[i] < vol20[i] * 0.7 && C[i] >= hi10c[i] * 0.97;
      const fDist = rvolA[i] >= 1.5 && clvPos < 0.35 && C[i] > e20[i]; const fStretch = ext > 4.0; const fFast = C[i] < e10[i] && e10[i] < e10[i - 1];
      const weak = [fMom, fAdx, fVol, fDist, fStretch, fFast].filter(Boolean).length; weakN[i] = weak;
      const weakening = wasUp && C[i] > e50[i] && weak >= 2; const extended = C[i] > e20[i] && ext > 4.0;
      const pbTrend = C[i] > e50[i] && e20[i] > e20[i - 5] && (e20[i] > e50[i] || inWave);
      pbZoneA[i] = pbTrend && L[i] <= e20[i] + 0.5 * a && (recentHigh[i] - C[i]) >= a && vol3[i] <= vol20[i];
      const dormant = volRatio[i] < 0.80 && !isn(bbwPR[i]) && bbwPR[i] < 50; const sideways = adx[i] < 20 && !trendUp;
      st[i] = breakdown ? 8 : earlyWave ? 2 : weakening ? 6 : extended ? 5 : pbZoneA[i] ? 4 : trendOK ? 3 : dormant ? 1 : sideways ? 7 : 0;
    } }
  // trade simulation (Pine order: pending exit, pending entry, manage, new signal). Presets: ATR trailing stop (close trigger), pillar exit with N-bar confirm, ext + cooldown guards.
  const P = RS.preset ? PRESETS[RS.preset - 1] : null;
  const sig = new Array(N).fill(false), inTrade = new Array(N).fill(false); const trades          = []; const ents           = []; const exits                               = []; const rejs                               = [];
  let tIn = false, pendB = false, pendStop = NA, pendX = 0, tEntryI = -1, tEntry = NA, tStop = NA, pilBelow = 0, cdBars = 999, whyIn = '', pendWhy = ''; let prevEC = false;
  let tFrac = 1, tTrims = 0, tLastTrim = -999, pendTrim = 0, pendTrimWhy = '', pendPass = 0, tPass0 = 0; let tTrimList                              = []; let prevPilOK = false;
  for (let i = 0; i < N; i++) {
    const ext = !isn(atr[i]) && atr[i] > 0 ? (C[i] - e20[i]) / atr[i] : 0;
    const gExt = !P || ext <= P.ext; const entryCond = pilOK[i] && gExt; const entEdge = entryCond && !prevEC; prevEC = entryCond;
    pilBelow = pilHold[i] ? 0 : pilBelow + 1; const confN = P ? P.confN : 1;
    let evExit = false;
    if (tIn && pendX > 0) { const px = O[i]; const retX = tTrimList.reduce((s, t) => s + t.pct / 100 * ((t.px / tEntry - 1) * 100), 0) + tFrac * ((px / tEntry - 1) * 100); trades.push({ inI: tEntryI, outI: i, inD: bars[tEntryI][0], outD: bars[i][0], inPx: tEntry, outPx: px, ret: retX, bars: i - tEntryI, why: whyIn + ' -> ' + pendWhy, trims: tTrimList.length ? tTrimList : undefined }); exits.push({ i, why: pendWhy }); tIn = false; pendX = 0; evExit = true; pendTrim = 0; }
    if (tIn && pendTrim > 0) { const tkS = Math.min(pendTrim / 100, tFrac - 0.05); if (tkS >= 0.02) { tTrimList.push({ i, d: bars[i][0], px: O[i], pct: Math.round(tkS * 100), why: pendTrimWhy }); tFrac -= tkS; if (O[i] > tEntry && tStop < tEntry) tStop = tEntry; } pendTrim = 0; }
    if (pendB) { pendB = false; if (!tIn && O[i] > nz(pendStop, 0)) { tIn = true; tEntry = O[i]; tEntryI = i; tStop = pendStop; ents.push(i); whyIn = (P ? P.name + ': ' : '') + 'Trend ' + sT[i - 1].toFixed(0) + ' Mom ' + sM[i - 1].toFixed(0) + ' Struct ' + sS[i - 1].toFixed(0) + (P ? ' Vol ' + sV[i - 1].toFixed(0) : ''); tFrac = 1; tTrims = 0; tLastTrim = 0; tTrimList = []; pendTrim = 0; tPass0 = pendPass; } }
    if (tIn) { inTrade[i] = true; entryLine[i] = tEntry;
      const closeBreak = !!P && C[i] <= tStop;
      if (P && closeBreak) { pendX = 1; pendWhy = 'closed ' + C[i] + ' under trailing stop ' + tStop.toFixed(2); }
      else if (pilBelow >= confN && !pilHold[i]) { pendX = 6; pendWhy = P ? 'pillars fell under exit level for ' + confN + ' bars' : 'pillars all fell under ' + RS.exit; }
      else if (!P && comp[i] < RS.scoreX) { pendX = 5; pendWhy = 'score collapse (' + comp[i].toFixed(0) + ' < ' + RS.scoreX + ')'; }
      else if (P && P.scale && pendTrim === 0 && tTrims < 2 && (i - tEntryI + 1) >= 2 && tFrac > 0.12 && ((i - tEntryI + 1) - tLastTrim) >= 3) {
        const scT1 = (tPass0 - pilPassN[i]) >= 1, scT2 = weakN[i] >= 3;
        if (scT1 || scT2) { tTrims++; tLastTrim = i - tEntryI + 1; pendTrim = 25; pendTrimWhy = 'scale-out ' + tTrims + '/2: ' + (scT1 ? 'pillars fading (' + pilPassN[i] + ' green vs ' + tPass0 + ' at entry) ' : '') + (scT2 ? weakN[i] + ' weakness flags' : ''); } }
      if (P && !isn(atr[i]) && pendX === 0) { const so = C[i] - P.mult * atr[i]; if (so > tStop) tStop = so; } }
    const pilEdge = pilOK[i] && !prevPilOK; prevPilOK = pilOK[i];
    cdBars = evExit ? 0 : Math.min(cdBars + 1, 999);
    const gCd = !P || cdBars >= P.cd;
    const s = entEdge && liq[i] && gCd;
    sig[i] = s;
    const rejTrig = (P ? pilEdge || entEdge : entEdge) && !tIn && !pendB;
    if (rejTrig && !liq[i]) rejs.push({ i, why: 'low liquidity' });
    else if (rejTrig && P && !gExt) rejs.push({ i, why: 'extended: ' + ext.toFixed(1) + ' ATR above EMA20 (limit ' + P.ext + ')' });
    else if (rejTrig && !gCd) rejs.push({ i, why: 'cooldown after the last exit' });
    if (s && !tIn && !pendB) { pendB = true; pendStop = P ? C[i] - P.mult * atr[i] : C[i] - 3 * atr[i]; pendPass = pilPassN[i]; }
  }
  if (tIn) { const i = N - 1; const retO = tTrimList.reduce((s, t) => s + t.pct / 100 * ((t.px / tEntry - 1) * 100), 0) + tFrac * ((C[i] / tEntry - 1) * 100); trades.push({ inI: tEntryI, outI: i, inD: bars[tEntryI][0], outD: bars[i][0], inPx: tEntry, outPx: C[i], ret: retO, bars: i - tEntryI, why: whyIn + ' -> still open', open: true, trims: tTrimList.length ? tTrimList : undefined }); }
  // stats from `from`
  const tr2 = trades.filter(t => t.inD >= from && !t.open); let eq = 1, pk = 1, dd = 0, w = 0, sb = 0, worst = 0, tot = 0;
  for (const t of tr2) { eq *= 1 + t.ret / 100; pk = Math.max(pk, eq); dd = Math.max(dd, (pk - eq) / pk); if (t.ret > 0) w++; sb += t.bars; worst = Math.min(worst, t.ret); tot += t.ret / 100; }
  const stats        = { n: tr2.length, wins: w, winRate: tr2.length ? w / tr2.length * 100 : 0, totalRet: (eq - 1) * 100, avgRet: tr2.length ? tot / tr2.length * 100 : 0, maxDD: dd * 100, avgBars: tr2.length ? sb / tr2.length : 0, worst: worst, from };
  return { sT, sM, sS, sV, sVl, sPA, sMt, sRs, comp, mom: momA, rvol: rvolA, adx, bbwPR, sqz: sqzA, entryLine, pilOK, liq, sig, pilHold, inTrade, st, rejs, ents, exits, trades, stats }; // port copy: sV/sVl/sPA/sMt/sRs exposed so the lanes can be pool keys
}
