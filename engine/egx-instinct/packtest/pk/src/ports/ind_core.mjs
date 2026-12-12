                                                                   
                                                                                                                                                              
                                                                                       
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             
                                                      
                                                                                                                               

const NA = NaN;
const isn = (x        ) => x !== x;
const arr = (n        ) => new Array        (n).fill(NA);
const first = (v          ) => { for (let i = 0; i < v.length; i++) if (!isn(v[i])) return i; return v.length; };

export function sma(v          , n        ) {
    const o = arr(v.length); const s0 = first(v); let sum = 0;
    for (let i = s0; i < v.length; i++) {
        sum += v[i]; if (i - s0 >= n) sum -= v[i - n];
        if (i - s0 >= n - 1) o[i] = sum / n;
    }
    return o;
}
// Pine ta.ema / ta.rma: seeded with the SMA of the first n valid values.
export function ema(v          , n        ) {
    const o = arr(v.length); const s0 = first(v); const a = 2 / (n + 1);
    for (let i = s0 + n - 1; i < v.length; i++) {
        o[i] = i === s0 + n - 1 ? v.slice(s0, s0 + n).reduce((x, y) => x + y, 0) / n : a * v[i] + (1 - a) * o[i - 1];
    }
    return o;
}
export function rma(v          , n        ) {
    const o = arr(v.length); const s0 = first(v); const a = 1 / n;
    for (let i = s0 + n - 1; i < v.length; i++) {
        o[i] = i === s0 + n - 1 ? v.slice(s0, s0 + n).reduce((x, y) => x + y, 0) / n : a * v[i] + (1 - a) * o[i - 1];
    }
    return o;
}
export function wma(v          , n        ) {
    const o = arr(v.length); const s0 = first(v); const d = n * (n + 1) / 2;
    for (let i = s0 + n - 1; i < v.length; i++) { let s = 0; for (let k = 0; k < n; k++) s += v[i - k] * (n - k); o[i] = s / d; }
    return o;
}
export function hma(v          , n        ) {
    const h = wma(v, Math.max(1, Math.floor(n / 2))); const f = wma(v, n);
    return wma(v.map((_, i) => 2 * h[i] - f[i]), Math.max(1, Math.round(Math.sqrt(n))));
}
export function dema(v          , n        ) { const e1 = ema(v, n); const e2 = ema(e1, n); return v.map((_, i) => 2 * e1[i] - e2[i]); }
export function stdev(v          , n        ) { // population, like Pine ta.stdev
    const o = arr(v.length); const m = sma(v, n);
    for (let i = 0; i < v.length; i++) if (!isn(m[i])) { let s = 0; for (let k = 0; k < n; k++) s += (v[i - k] - m[i]) ** 2; o[i] = Math.sqrt(s / n); }
    return o;
}
export function highest(v          , n        ) { const o = arr(v.length); for (let i = n - 1; i < v.length; i++) { let m = -Infinity; for (let k = 0; k < n; k++) m = Math.max(m, v[i - k]); o[i] = m; } return o; }
export function lowest(v          , n        ) { const o = arr(v.length); for (let i = n - 1; i < v.length; i++) { let m = Infinity; for (let k = 0; k < n; k++) m = Math.min(m, v[i - k]); o[i] = m; } return o; }
export function trueRange(b       ) { return b.map((x, i) => i === 0 ? x[2] - x[3] : Math.max(x[2] - x[3], Math.abs(x[2] - b[i - 1][4]), Math.abs(x[3] - b[i - 1][4]))); }
export function atr(b       , n        ) { return rma(trueRange(b), n); }
export function rsi(c          , n        ) {
    const up = arr(c.length), dn = arr(c.length);
    for (let i = 1; i < c.length; i++) { const d = c[i] - c[i - 1]; up[i] = Math.max(d, 0); dn[i] = Math.max(-d, 0); }
    const u = rma(up, n), d = rma(dn, n);
    return c.map((_, i) => isn(u[i]) || isn(d[i]) ? NA : d[i] === 0 ? 100 : u[i] === 0 ? 0 : 100 - 100 / (1 + u[i] / d[i]));
}
export function macd(c          , f        , s        , g        ) {
    const e1 = ema(c, f), e2 = ema(c, s); const m = c.map((_, i) => e1[i] - e2[i]); const sig = ema(m, g);
    return { m, sig, h: m.map((x, i) => x - sig[i]) };
}
export function stoch(b       , k        , sk        , d        ) {
    const hh = highest(b.map(x => x[2]), k), ll = lowest(b.map(x => x[3]), k);
    const raw = b.map((x, i) => hh[i] === ll[i] ? NA : isn(hh[i]) ? NA : 100 * (x[4] - ll[i]) / (hh[i] - ll[i]));
    const K = sma(raw, sk); return { K, D: sma(K, d) };
}
export function adx(b       , n        ) {
    const pdm = arr(b.length), mdm = arr(b.length);
    for (let i = 1; i < b.length; i++) {
        const up = b[i][2] - b[i - 1][2], dn = b[i - 1][3] - b[i][3];
        pdm[i] = up > dn && up > 0 ? up : 0; mdm[i] = dn > up && dn > 0 ? dn : 0;
    }
    const tr = rma(trueRange(b).map((x, i) => i === 0 ? NA : x), n); const p = rma(pdm, n), m = rma(mdm, n);
    const pdi = p.map((x, i) => 100 * x / tr[i]), mdi = m.map((x, i) => 100 * x / tr[i]);
    const dx = pdi.map((x, i) => 100 * Math.abs(x - mdi[i]) / (x + mdi[i]));
    return { pdi, mdi, adx: rma(dx, n) };
}
export function obv(b       ) { const o = arr(b.length); let s = 0; o[0] = 0; for (let i = 1; i < b.length; i++) { s += b[i][4] > b[i - 1][4] ? b[i][5] : b[i][4] < b[i - 1][4] ? -b[i][5] : 0; o[i] = s; } return o; }
export function cci(b       , n        ) {
    const tp = b.map(x => (x[2] + x[3] + x[4]) / 3); const m = sma(tp, n); const o = arr(b.length);
    for (let i = n - 1; i < b.length; i++) { let d = 0; for (let k = 0; k < n; k++) d += Math.abs(tp[i - k] - m[i]); d /= n; o[i] = d === 0 ? 0 : (tp[i] - m[i]) / (0.015 * d); }
    return o;
}
export function willr(b       , n        ) { const hh = highest(b.map(x => x[2]), n), ll = lowest(b.map(x => x[3]), n); return b.map((x, i) => hh[i] === ll[i] ? NA : -100 * (hh[i] - x[4]) / (hh[i] - ll[i])); }
export function roc(c          , n        ) { return c.map((x, i) => i < n ? NA : 100 * (x / c[i - n] - 1)); }
export function mfi(b       , n        ) {
    const tp = b.map(x => (x[2] + x[3] + x[4]) / 3); const o = arr(b.length);
    for (let i = n; i < b.length; i++) { let p = 0, q = 0; for (let k = 0; k < n; k++) { const j = i - k; const f = tp[j] * b[j][5]; if (tp[j] > tp[j - 1]) p += f; else if (tp[j] < tp[j - 1]) q += f; } o[i] = q === 0 ? 100 : 100 - 100 / (1 + p / q); }
    return o;
}
export function supertrend(b       , n        , m        ) {
    const a = atr(b, n); const up = arr(b.length), dn = arr(b.length), dir = new Array        (b.length).fill(1);
    const fu = arr(b.length), fl = arr(b.length);
    for (let i = 0; i < b.length; i++) {
        if (isn(a[i])) continue; const hl2 = (b[i][2] + b[i][3]) / 2; let u = hl2 + m * a[i], l = hl2 - m * a[i];
        if (i > 0 && !isn(fu[i - 1])) { if (!(u < fu[i - 1] || b[i - 1][4] > fu[i - 1])) u = fu[i - 1]; if (!(l > fl[i - 1] || b[i - 1][4] < fl[i - 1])) l = fl[i - 1]; }
        fu[i] = u; fl[i] = l;
        if (i > 0 && !isn(fu[i - 1])) { dir[i] = dir[i - 1] === -1 && b[i][4] > fu[i - 1] ? 1 : dir[i - 1] === 1 && b[i][4] < fl[i - 1] ? -1 : dir[i - 1]; } else dir[i] = 1;
        if (dir[i] === 1) up[i] = l; else dn[i] = u;
    }
    return { up, dn };
}
export function psar(b       , step        , maxStep        ) {
    const o = arr(b.length); if (b.length < 2) return o;
    let long = b[1][4] >= b[0][4]; let af = step; let ep = long ? b[0][2] : b[0][3]; let sar = long ? b[0][3] : b[0][2];
    ep = long ? Math.max(b[0][2], b[1][2]) : Math.min(b[0][3], b[1][3]);
    o[0] = NA; o[1] = sar;
    for (let i = 2; i < b.length; i++) {
        sar = sar + af * (ep - sar);
        if (long) { sar = Math.min(sar, b[i - 1][3], b[i - 2][3]); if (b[i][3] < sar) { long = false; sar = ep; ep = b[i][3]; af = step; } else if (b[i][2] > ep) { ep = b[i][2]; af = Math.min(af + step, maxStep); } }
        else { sar = Math.max(sar, b[i - 1][2], b[i - 2][2]); if (b[i][2] > sar) { long = true; sar = ep; ep = b[i][2]; af = step; } else if (b[i][3] < ep) { ep = b[i][3]; af = Math.min(af + step, maxStep); } }
        o[i] = sar;
    }
    return o;
}
const mid = (b       , n        ) => { const h = highest(b.map(x => x[2]), n), l = lowest(b.map(x => x[3]), n); return h.map((x, i) => (x + l[i]) / 2); };
export function ichimoku(b       , t        , k        , s        , d        ) {
    const len = b.length + d; const conv = mid(b, t), base = mid(b, k); const sa = arr(len), sb = arr(len), lag = arr(len);
    const m52 = mid(b, s);
    for (let i = 0; i < b.length; i++) { if (!isn(conv[i]) && !isn(base[i])) sa[i + d] = (conv[i] + base[i]) / 2; if (!isn(m52[i])) sb[i + d] = m52[i]; if (i - d >= 0) lag[i - d] = b[i][4]; }
    return { conv: conv.concat(arr(d)), base: base.concat(arr(d)), sa, sb, lag };
}

const P = ['#c98a00', '#3b6fd4', '#8e44ad', '#d35400', '#16a085', '#c0392b'];

// ---- COMBO v4 port (Range Filter 100x4 + LNL FOMC) ----
export function rangeFilter(c          , per        , mult        ) {
    const n = c.length; const d = c.map((x, i) => i === 0 ? NA : Math.abs(x - c[i - 1]));
    const sm = ema(ema(d, per), per * 2 - 1).map(x => x * mult);
    const filt = arr(n), rf = new Array        (n).fill(0); let up = 0, dn = 0;
    for (let i = 0; i < n; i++) {
        const pf = i === 0 || isn(filt[i - 1]) ? 0 : filt[i - 1]; const s = sm[i];
        if (!isn(s)) filt[i] = c[i] > pf ? (c[i] - s < pf ? pf : c[i] - s) : (c[i] + s > pf ? pf : c[i] + s);
        if (i > 0) { const f1 = filt[i - 1]; if (filt[i] > f1) { up++; dn = 0; } else if (filt[i] < f1) { dn++; up = 0; } }
        rf[i] = c[i] > filt[i] && up > 0 ? 1 : c[i] < filt[i] && dn > 0 ? -1 : (i > 0 ? rf[i - 1] : 0);
    }
    return { filt, rf };
}
export function lnl(b       , k1 = 1.2, k2 = 1.0) {
    const c = b.map(x => x[4]); const tr = ema(c, 13), t8 = ema(trueRange(b), 8); const n = b.length;
    const out = new Array        (n).fill(0); let t1 = 0, t2 = 0;
    for (let i = 0; i < n; i++) {
        if (!isn(tr[i]) && !isn(t8[i])) {
            t1 = c[i] > tr[i] + k1 * t8[i] ? 1 : c[i] < tr[i] - k1 * t8[i] ? -1 : t1;
            t2 = c[i] > tr[i] + k2 * t8[i] ? 1 : c[i] < tr[i] - k2 * t8[i] ? -1 : t2;
        }
        out[i] = t1 === 1 && t2 === 1 ? 1 : t1 === -1 && t2 === -1 ? -1 : 0;
    }
    return out;
}
export function comboPos(rf          , ln          ) {
    let p = 0, armed = true; return rf.map((r, i) => {
        const bull = r === 1 && ln[i] === 1, bear = r === -1 && ln[i] === -1;
        if (p === 0) { if (!bull) armed = true; if (bull && armed) p = 1; } else if (bear) { p = 0; armed = true; }
        return p;
    });
}
const G = '#27c22e', R = '#ff0000', N = '#434651';
function weekKey(d        ) { const x = new Date(d.slice(0, 10) + 'T00:00:00Z'); return Math.floor((x.getTime() / 86400000 - x.getUTCDay() + 4) / 7); }
function lnlSeries(b       , atrLen        , htf         )         {
    const n = b.length; const c = b.map(x => x[4]), v = b.map(x => x[5]);
    const vw = (k        ) => { const a = sma(c.map((x, i) => x * v[i]), k), d = sma(v, k); return a.map((x, i) => x / d[i]); };
    const e8 = vw(8), e13 = vw(13), e21 = vw(21), e34 = vw(34);
    const tr = ema(c, 13), tr8 = ema(trueRange(b), 8), atr = tr8.map(x => x * atrLen / 100), atrB = tr8.map(x => x * (atrLen - 20) / 100);
    const bu = b.map((x, i) => i && x[2] - b[i - 1][2] > b[i - 1][3] - x[3] && x[2] - b[i - 1][2] > 0 ? x[2] - b[i - 1][2] : 0);
    const bd = b.map((x, i) => i && b[i - 1][3] - x[3] > x[2] - b[i - 1][2] && b[i - 1][3] - x[3] > 0 ? b[i - 1][3] - x[3] : 0);
    const trr = rma(trueRange(b), 14), up = rma(bu, 14).map((x, i) => 100 * x / trr[i]), dn = rma(bd, 14).map((x, i) => 100 * x / trr[i]);
    const adxx = up.map((x, i) => x + dn[i] > 0 ? 100 * Math.abs(x - dn[i]) / (x + dn[i]) : NA), adx = rma(adxx, 14);
    const barCol           = [], tcol           = [], scol           = [], ccol           = [], hcol           = [];
    const trend = arr(n), stop = arr(n), stopB = arr(n), h2 = arr(n); let T = 0, TB = 0;
    // HTF (weekly, Sun-Thu weeks). Pine request.security without lookahead: developing HTF bar values on each daily bar.
    const wC           = [], wV           = [], wTR           = []; let wk = NaN, wH = 0, wL = 0, wVol = 0; let wEma13           = [], wTr8           = [];
    const vwmaW = (k        , cl        , vo        ) => { const m = wC.length; if (m + 1 < k) return NA; let s = cl * vo, sv = vo; for (let q = 1; q < k; q++) { s += wC[m - q] * wV[m - q]; sv += wV[m - q]; } return s / sv; };
    const emaW = (k        , hist          , cur        , series          ) => { const m = series.length; if (m >= k) return (2 / (k + 1)) * cur + (1 - 2 / (k + 1)) * hist[m - 1]; if (m === k - 1) { return (series.reduce((x, y) => x + y, cur)) / k; } return NA; };
    let TH = 0; let hHold = NA, hcHold = '';
    for (let i = 0; i < n; i++) {
        barCol[i] = up[i] > dn[i] && adx[i] > 20 ? G : up[i] < dn[i] && adx[i] > 20 ? R : N;
        const k = weekKey(b[i][0]);
        if (k !== wk) { if (!isNaN(wk)) { const pc = wC.length ? wC[wC.length - 1] : NA; const prevClose = i ? b[i - 1][4] : NA; const trw = isn(pc) ? wH - wL : Math.max(wH - wL, Math.abs(wH - pc), Math.abs(wL - pc)); wC.push(prevClose); wV.push(wVol); wTR.push(trw); wEma13 = ema(wC, 13); wTr8 = ema(wTR, 8); } wk = k; wH = b[i][2]; wL = b[i][3]; wVol = b[i][5]; } else { wH = Math.max(wH, b[i][2]); wL = Math.min(wL, b[i][3]); wVol += b[i][5]; }
        if (htf && wC.length >= 12) {
            const pc = wC[wC.length - 1]; const trw = Math.max(wH - wL, Math.abs(wH - pc), Math.abs(wL - pc));
            const ev13 = emaW(13, wEma13, c[i], wC), etr = emaW(8, wTr8, trw, wTR);
            const a8 = vwmaW(8, c[i], wVol), a13 = vwmaW(13, c[i], wVol), a21 = vwmaW(21, c[i], wVol), a34 = vwmaW(34, c[i], wVol);
            if (![ev13, etr, a8, a13, a21, a34].some(isn)) {
                const eu = a8 > a13 && a13 > a21 && a21 > a34, ed = a8 < a13 && a13 < a21 && a21 < a34;
                const wEnd = i === n - 1 || weekKey(b[i + 1][0]) !== k; if (wEnd) { hHold = ev13; hcHold = ed && c[i] <= ev13 ? R : eu && c[i] >= ev13 ? G : N; } h2[i] = hHold; hcol[i] = hcHold;
                TH = c[i] > ev13 + etr * atrLen / 100 ? 1 : c[i] < ev13 - etr * atrLen / 100 ? -1 : TH;
            } else { h2[i] = hHold; hcol[i] = hcHold; }
        } else hcol[i] = '';
        if (isn(tr[i]) || isn(atr[i])) { tcol[i] = ''; scol[i] = ''; ccol[i] = ''; continue; }
        const eu = e8[i] > e13[i] && e13[i] > e21[i] && e21[i] > e34[i], ed = e8[i] < e13[i] && e13[i] < e21[i] && e21[i] < e34[i];
        trend[i] = tr[i];
        tcol[i] = ed && c[i] <= tr[i] ? R : eu && c[i] >= tr[i] ? G : N;
        T = c[i] > tr[i] + atr[i] ? 1 : c[i] < tr[i] - atr[i] ? -1 : T;
        TB = c[i] > tr[i] + atrB[i] ? 1 : c[i] < tr[i] - atrB[i] ? -1 : TB;
        stop[i] = T === 1 ? tr[i] - atr[i] : T === -1 ? tr[i] + atr[i] : (i ? stop[i - 1] : NA);
        stopB[i] = TB === 1 ? tr[i] - atrB[i] : TB === -1 ? tr[i] + atrB[i] : (i ? stopB[i - 1] : NA);
        scol[i] = T === 1 ? G : R; ccol[i] = T === 1 ? 'rgba(7,255,17,0.25)' : 'rgba(255,0,0,0.246)';
    }
    const bcol = stopB.map((_, i) => isn(stopB[i]) ? '' : (stopB[i] < tr[i] ? G : R));
    const lines         = [{ name: 'Trend (EMA 13)', v: trend, color: N, w: 2, cols: tcol }, { name: 'Stop line 1', v: stop, color: G, w: 1.6, cols: scol, dash: true }, { name: 'Stop line 2', v: stopB, color: G, w: 1.6, cols: bcol, dash: true }];
    if (htf) lines.push({ name: 'HTF trend (Weekly, verified vs TV)', v: h2, color: N, w: 2.5, cols: hcol });
    return { barCol, lines, fill: { a: 0, b: 1, up: ccol[0], down: ccol[0], cols: ccol } };
}
export function lnlSystem(b       , atrLen        , htf = 1)         { return lnlSeries(b, atrLen, htf > 0); }
export function comboOverlay(b       , per        , mult        )         {
    const n = b.length; const c = b.map(x => x[4]); const r = rangeFilter(c, per, mult); const ln = lnl(b); const pos = comboPos(r.rf, ln);
    const tr = ema(c, 13), band = ema(trueRange(b), 8); const lnLine = arr(n); const lc           = [], rc           = [], bg           = [];
    for (let i = 0; i < n; i++) {
        lnLine[i] = ln[i] === 1 ? tr[i] - band[i] : ln[i] === -1 ? tr[i] + band[i] : tr[i];
        lc[i] = !isn(lnLine[i]) ? (ln[i] === 1 ? 'rgba(0,230,118,0.9)' : ln[i] === -1 ? 'rgba(255,0,0,0.9)' : 'rgba(128,128,128,0.7)') : '';
        rc[i] = !isn(r.filt[i]) ? (r.rf[i] === 1 ? 'rgba(0,160,0,0.8)' : 'rgba(255,0,0,0.8)') : '';
        bg[i] = pos[i] === 1 ? 'rgba(0,160,0,0.10)' : '';
    }
    const marks                               = []; pos.forEach((x, i) => { const pv = i ? pos[i - 1] : 0; if (x === 1 && pv === 0) marks.push({ i, dir: 1 }); if (x === 0 && pv === 1) marks.push({ i, dir: -1 }); });
    const L = n - 1; const rl = r.rf[L], ll = ln[L];
    return { marks, bg, lines: [{ name: 'Range Filter', v: r.filt, color: '#00a000', w: 2, cols: rc }, { name: 'LNL line', v: lnLine, color: '#00e676', w: 1.3, cols: lc }],
        tags: [{ i: L, v: r.filt[L], text: 'RF ' + (rl === 1 ? 'bull' : rl === -1 ? 'bear' : '-'), color: rl === 1 ? '#16a34a' : '#dc2626' }, { i: L, v: lnLine[L], text: 'LNL ' + (ll === 1 ? 'bull' : ll === -1 ? 'bear' : 'neutral'), color: ll === 1 ? '#16a34a' : ll === -1 ? '#dc2626' : '#808080' }] };
}
import { radar, RS } from './radar.mjs';
import { pacCalc, pacDbg } from './pac_core.mjs';
const TEAL = '#26a69a', RED = '#ef5350', AMB = '#ffb300', GRY = '#787b86', BLU = '#2962ff';
const heat = (s        ) => { const v = Math.max(0, Math.min(100, nz0(s))); const mix = (c1          , c2          , t        ) => 'rgb(' + c1.map((x, k) => Math.round(x + (c2[k] - x) * t)).join(',') + ')'; const lo = [239, 83, 80], mid = [255, 179, 0], hi = [38, 166, 154]; return v < 50 ? mix(lo, mid, v / 50) : mix(mid, hi, (v - 50) / 50); };
function nz0(x        ) { return x !== x ? 0 : x; }
const rgba = (hex        , a        ) => { const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; };
const konst = (n        , v        , from = 0) => Array.from({ length: n }, (_, i) => (i >= from ? v : NA));
function radarRes(b       )         { const r = radar(b       ); const marks                                                                            = [];
  const cut = (s        , n        ) => (s.length > n ? s.slice(0, n) + '…' : s);
  const f1 = (x        ) => String(Math.round(x));
  r.ents.forEach(e => { const k = Math.max(0, e - 1); marks.push({ i: k, dir: 1, text: 'BUY · PIL\n' + cut('Pillars ' + [RS.pT ? 'Trend ' + f1(r.sT[k]) + '≥' + RS.enter : '', RS.pM ? 'Mom ' + f1(r.sM[k]) + '≥' + RS.enter : '', RS.pS ? 'Struct ' + f1(r.sS[k]) + '≥' + RS.enter : ''].filter(Boolean).join('  ') + ' | ALL', 44), color: TEAL, tip: 'BUY (fills next bar open): Trend ' + f1(r.sT[k]) + ', Momentum ' + f1(r.sM[k]) + ', Structure ' + f1(r.sS[k]) + ': every enabled pillar >= ' + RS.enter + ' (logic ALL), liquidity OK.' }); });
  r.exits.forEach(e => { const k = Math.max(0, e.i - 1); const t = r.trades.find(q => q.outI === e.i); const sc = e.why.startsWith('score'); const pl = t ? 'P&L ' + (t.ret >= 0 ? '+' : '') + t.ret.toFixed(1) + '% · ' + t.bars + ' bars · ' : '';
    const fail = ([['Trend', r.sT[k], RS.pT], ['Mom', r.sM[k], RS.pM], ['Struct', r.sS[k], RS.pS]]                               ).filter(q => q[2] && q[1] < RS.exit).map(q => q[0] + ' ' + f1(q[1]) + '<' + RS.exit).join(' ');
    marks.push({ i: k, dir: -1, text: 'SELL · ' + (sc ? 'SCORE' : 'PILLAR') + '\n' + cut(pl + (sc ? 'score collapsed to ' + f1(r.comp[k]) : 'pillars fell: ' + fail), 44), color: '#f06292', tip: 'SELL (fills next bar open): ' + (t ? t.why : e.why) + '. ' + pl }); });
  if (RS.rej) r.rejs.forEach(e => marks.push({ i: e.i, dir: 1, text: '✗ LIQ\n' + cut(e.why, 40), color: 'rgba(120,123,134,0.85)', tip: 'Signal REJECTED: pillars fired but ' + e.why + ' (value traded or zero-volume days failed the liquidity guard).' }));
  marks.sort((a, c) => a.i - c.i);
  const bg = r.st.map(x => !RS.shade ? '' : (x === 1 ? 'rgba(120,123,134,0.13)' : x === 2 ? 'rgba(38,166,154,0.16)' : ''));
  return { marks, bg, lines: [{ name: 'Entry', v: r.entryLine, color: GRY, w: 1 }] }; }
const laneCols = (v          , f                       ) => v.map(x => (x !== x ? '' : f(x)));
function laneScore(b       )         { const r = radar(b       ); const n = b.length; const sig           = new Array(n).fill(NA); r.ents.forEach(e => { sig[Math.max(0, e - 1)] = 108; }); r.exits.forEach(e => { sig[Math.max(0, e.i - 1)] = 108; });
  const cols = laneCols(r.comp, heat); return { range: [0, 114], fill: { a: 1, b: 0, up: 'rgba(0,0,0,0)', down: 'rgba(0,0,0,0)', cols: r.comp.map(x => (x !== x ? '' : rgba('#26a69a', 0.0) && heat(x).replace('rgb', 'rgba').replace(')', ',0.28)'))) },
    lines: [{ name: 'base', v: konst(n, 0), color: 'rgba(0,0,0,0)' }, { name: 'Composite Score', v: r.comp, color: AMB, w: 2, cols }, { name: 'signals', v: sig, color: TEAL, style: 'dots' }], levels: [] }; }
function laneVol(b       )         { const r = radar(b       ); const n = b.length; const h = r.rvol.map(x => Math.max(0, Math.min(100, x / 4 * 100)));
  const cols = b.map((x, i) => (r.rvol[i] >= 1.5 && x[4] >= x[1] ? rgba(TEAL, 0.8) : r.rvol[i] >= 1.5 ? rgba(RED, 0.8) : r.rvol[i] < 0.7 ? rgba(GRY, 0.2) : rgba(GRY, 0.5)));
  return { range: [0, 112], lines: [{ name: 'Relative Volume', v: h, color: TEAL, style: 'hist', cols }, { name: 'Ignition RVOL threshold (2x)', v: konst(n, 50), color: rgba('#ffd54f', 0.7), dash: true, w: 1 }] }; }
function laneMom(b       )         { const r = radar(b       ); const n = b.length; const m = r.mom.map(x => x / 2);
  const cols = r.mom.map(x => (x !== x ? '' : rgba(x >= 0 ? TEAL : RED, 1 - (0.8 - Math.min(Math.abs(x), 100) * 0.006))));
  return { range: [-50, 50], lines: [{ name: 'Momentum', v: m, color: TEAL, style: 'hist', cols }, { name: 'Momentum ENTER (60)', v: konst(n, 10), color: rgba(TEAL, 0.65), dash: true, w: 1 }, { name: 'Momentum EXIT (40)', v: konst(n, -10), color: rgba(RED, 0.65), dash: true, w: 1 }], levels: [0] }; }
function lanePil(b       , which           )         { const r = radar(b       ); const n = b.length; const s = which === 'T' ? r.sT : r.sS;
  const col = (x        ) => (x >= 60 ? TEAL : x >= 40 ? AMB : RED); const cols = laneCols(s, col);
  const lines         = [{ name: 'base', v: konst(n, 0), color: 'rgba(0,0,0,0)' }, { name: which === 'T' ? 'Trend score' : 'Structure score', v: s, color: TEAL, w: 2, cols }];
  if (which === 'T') lines.push({ name: 'ADX', v: r.adx.map(x => Math.min(x, 50) * 2), color: rgba(GRY, 0.9), w: 1 });
  lines.push({ name: 'ENTER (60)', v: konst(n, 60), color: rgba(TEAL, 0.65), dash: true, w: 1 }, { name: 'EXIT (40)', v: konst(n, 40), color: rgba(RED, 0.65), dash: true, w: 1 });
  return { range: [0, 100], lines, fill: { a: 1, b: 0, up: '', down: '', cols: s.map(x => (x !== x ? '' : col(x) === TEAL ? rgba(TEAL, 0.12) : col(x) === AMB ? rgba(AMB, 0.12) : rgba(RED, 0.12))) } }; }
function laneVolat(b       )         { const r = radar(b       ); const n = b.length;
  return { range: [0, 100], lines: [{ name: 'BB-width percentile', v: r.bbwPR, color: BLU, w: 1 }, { name: 'zero', v: konst(n, 0), color: 'rgba(0,0,0,0)' }, { name: 'Squeeze zone', v: r.sqz.map(x => (x ? 100 : NA)), color: rgba('#a1887f', 0.3), style: 'hist', cols: r.sqz.map(x => (x ? rgba('#a1887f', 0.35) : '')) }],
    fill: { a: 0, b: 1, up: '', down: '', cols: r.bbwPR.map(x => (x !== x ? '' : 'rgba(41,98,255,0.9)')) } }; }
const LANES                                                   = [[laneScore, 520, 1.8, 'SCORE'], [laneVol, 390, 1, 'VOLUME'], [laneMom, 260, 1, 'MOMENTUM'], [b => lanePil(b, 'T'), 130, 1, 'TREND'], [laneVolat, 0, 1, 'VOLATILITY'], [b => lanePil(b, 'S'), -130, 1, 'STRUCTURE']];
function laneStack(b       )         { const lines         = []; const fills         = []; const n = b.length;
  LANES.forEach(([f, base, sc]) => { const r = f(b); const off = lines.length; const mom = base === 260;
    r.lines.forEach(l => { const o       = { ...l, v: l.v.map(x => (x !== x ? x : base + x * sc)) }; if (l.style === 'hist') o.base = mom ? base : base; lines.push(o); });
    if (r.fill) fills.push({ ...r.fill, a: r.fill.a + off, b: r.fill.b + off });
    lines.push({ name: 'base', v: konst(n, base), color: base === 520 ? 'rgba(160,160,170,0.8)' : 'rgba(41,98,255,0.9)', w: 1 }); });
  return { range: [-150, 710], lines, fills, levels: [] }; }

// ---- UT Bot Alerts (QuantNomad, Pine v4) exact port. a=Key Value, c=ATR period, h=Heikin Ashi source ----

// Apex Trend & Liquidity Master (DarkPoolCrypto, MPL 2.0) - ported from the pasted source. Exact: trend cloud, state, signals, volume/RSI filters, pivot zones. Not ported: HUD table, bar colours are optional.
export function apexTrend(b       , maType        , len        , mult        , useVol        , useRsi        , liqLen        )         {
    const n = b.length; const c = b.map(x => x[4]); const R         = { lines: [], marks: [], boxes: [] }; if (n < len + 2) return R;
    const base = maType === 0 ? ema(c, len) : maType === 1 ? sma(c, len) : maType === 2 ? hma(c, len) : rma(c, len);
    const at = atr(b, len); const up = base.map((x, i) => x + at[i] * mult), lo = base.map((x, i) => x - at[i] * mult);
    const tr           = new Array(n).fill(0); const col           = []; const barCol           = [];
    const vma = sma(b.map(x => x[5]), 20); const rs = rsi(c, 14);
    let t = 0;
    for (let i = 0; i < n; i++) {
        const prev = t;
        if (!isn(up[i]) && c[i] > up[i]) t = 1; else if (!isn(lo[i]) && c[i] < lo[i]) t = -1;
        tr[i] = t; col.push(t === 1 ? 'rgba(0,230,118,0.2)' : 'rgba(255,23,68,0.2)'); barCol.push(t === 1 ? '#00E676' : t === -1 ? '#FF1744' : '#78909C');
        const cv = !(useVol > 0) || (!isn(vma[i]) && b[i][5] > vma[i]);
        const sell = t === -1 && prev !== -1 && cv && (!(useRsi > 0) || rs[i] > 30), buy = t === 1 && prev !== 1 && cv && (!(useRsi > 0) || rs[i] < 70);
        if (buy) R.marks .push({ i, dir: 1, text: 'BUY', color: '#00E676', tip: 'Apex BUY: trend flipped up (close above HMA+ATR cloud), volume above its 20-bar average' });
        if (sell) R.marks .push({ i, dir: -1, text: 'SELL', color: '#FF1744', tip: 'Apex SELL: trend flipped down (close below the cloud), volume above its 20-bar average' });
    }
    R.lines.push({ name: 'Upper', v: up, color: 'rgba(0,0,0,0)' }, { name: 'Lower', v: lo, color: 'rgba(0,0,0,0)' }, { name: 'Baseline', v: base, color: '#78909C', w: 1 });
    R.fill = { a: 0, b: 1, up: '', down: '', cols: col };
    R.barCol = barCol;
    // pivot zones: last 5 per side, mitigated ones (checked on the last bar only, as in the source) removed
    const sup                                          = [], dem                                          = [];
    for (let i = liqLen * 2; i < n; i++) {
        const p = i - liqLen; let isH = true, isL = true;
        for (let k = 1; k <= liqLen; k++) { if (!(b[p][2] > b[p - k][2])) isH = false; if (!(b[p][2] >= b[p + k][2])) isH = false; if (!(b[p][3] < b[p - k][3])) isL = false; if (!(b[p][3] <= b[p + k][3])) isL = false; }
        if (isH) { sup.push({ k: p, lo: Math.max(b[p][1], b[p][4]), hi: b[p][2] }); if (sup.length > 5) sup.shift(); }
        if (isL) { dem.push({ k: p, lo: b[p][3], hi: Math.min(b[p][1], b[p][4]) }); if (dem.length > 5) dem.shift(); }
    }
    const last = n - 1;
    sup.filter(z => !(c[last] > z.lo)).forEach(z => R.boxes .push({ a: z.k, b: last, lo: z.lo, hi: z.hi, fill: 'rgba(255,23,68,0.15)', border: 'rgba(255,23,68,0.4)', text: 'Supply', tcol: 'rgba(120,120,120,0.9)' }));
    dem.filter(z => !(c[last] < z.hi)).forEach(z => R.boxes .push({ a: z.k, b: last, lo: z.lo, hi: z.hi, fill: 'rgba(0,230,118,0.15)', border: 'rgba(0,230,118,0.4)', text: 'Demand', tcol: 'rgba(120,120,120,0.9)' }));
    return R;
}

// Probabilistic ICT Order Blocks (Dollar701, MPL 2.0): order-block structure, tests, win/loss counting and win-rate table ported from the pasted source. NOT ported: the GBM machine-learning probability (external library), 3D depth drawing. Block text shows no probability.
export function ictOB(b       , L        , maxB        , delBreak        )         {
    const n = b.length; const R         = { lines: [], marks: [], boxes: [], panel: [] }; if (n < L * 2 + 3) return R;
    const hl = highest(b.map(x => x[2]), L), ll = lowest(b.map(x => x[3]), L);
                                                                       
    let bull       = [], bear       = []; let bw = 0, bl = 0, sw = 0, sl = 0;
    const ov = (a      , t        , bt        ) => a.some(e => t >= e.bot && bt <= e.top);
    for (let i = 0; i < n; i++) {
        const c = b[i][4];
        for (let k = bull.length - 1; k >= 0; k--) { const o = bull[k]; if (!o.tested && b[i][3] <= o.top) o.tested = true; let res = false;
            if (o.tested && c > o.top) { bw++; res = true; R.marks .push({ i, dir: 1, sym: 'W', color: '#00e5ff', tip: 'Bullish OB win: price retested the block and closed above its top.' }); }
            else if (c < o.bot) { bl++; res = true; R.marks .push({ i, dir: 1, sym: 'X', color: '#00e5ff', tip: 'Bullish OB loss: price closed below the block bottom.' }); }
            if (res && delBreak > 0) bull.splice(k, 1); }
        for (let k = bear.length - 1; k >= 0; k--) { const o = bear[k]; if (!o.tested && b[i][2] >= o.bot) o.tested = true; let res = false;
            if (o.tested && c < o.bot) { sw++; res = true; R.marks .push({ i, dir: -1, sym: 'W', color: '#ff1744', tip: 'Bearish OB win: price retested the block and closed below its bottom.' }); }
            else if (c > o.top) { sl++; res = true; R.marks .push({ i, dir: -1, sym: 'X', color: '#ff1744', tip: 'Bearish OB loss: price closed above the block top.' }); }
            if (res && delBreak > 0) bear.splice(k, 1); }
        if (i < L + 2) continue;
        const mb = c > hl[i - 1] && b[i - 1][4] <= hl[i - 2], ms = c < ll[i - 1] && b[i - 1][4] >= ll[i - 2];
        if (i < L * 2 + 1) continue;
        if (mb) { let li = 1; for (let k = 1; k <= L * 2; k++) if (b[i - k][4] < b[i - k][1] && b[i - k][3] < b[i - li][3]) li = k; const t = b[i - li][2], bt = b[i - li][3];
            if (!ov(bull, t, bt) && !ov(bear, t, bt)) { bull.unshift({ top: t, bot: bt, x: i - li, tested: false }); if (bull.length > maxB) bull.pop(); } }
        if (ms) { let hi = 1; for (let k = 1; k <= L * 2; k++) if (b[i - k][4] > b[i - k][1] && b[i - k][2] > b[i - hi][2]) hi = k; const t = b[i - hi][2], bt = b[i - hi][3];
            if (!ov(bear, t, bt) && !ov(bull, t, bt)) { bear.unshift({ top: t, bot: bt, x: i - hi, tested: false }); if (bear.length > maxB) bear.pop(); } }
    }
    const last = n - 1;
    bull.forEach(o => R.boxes .push({ a: o.x, b: last, lo: o.bot, hi: o.top, fill: 'rgba(0,229,255,0.15)', border: '#00e5ff', text: 'Bullish OB', tcol: '#0b7285' }));
    bear.forEach(o => R.boxes .push({ a: o.x, b: last, lo: o.bot, hi: o.top, fill: 'rgba(255,23,68,0.15)', border: '#ff1744', text: 'Bearish OB', tcol: '#b71c1c' }));
    const wr = (w        , l        ) => (w + l > 0 ? (w / (w + l) * 100).toFixed(1) + '% (' + (w + l) + ')' : 'N/A');
    R.panelFull = true; R.panel = [['Bull OB win rate', wr(bw, bl)], ['Bear OB win rate', wr(sw, sl)], ['Overall win rate', wr(bw + sw, bl + sl)]];
    return R;
}

// ALGOX V6_1_24 core (SAIYAN OCC): ALMA(close) vs ALMA(open) cross, exactly as in the pasted source (ta.alma, offset 2, sigma 5, length 50). Entries only (long = cross up, short = cross down). The SL/TP ladder is in the backtest script, not drawn. Source "alternate resolution" (15m x10) is not used: it runs on the chart timeframe.
export function almaS(v          , len        , off        , sig        ) {
    const o = arr(v.length); const m = Math.floor(off * (len - 1)), sd = len / sig; const w           = []; let nm = 0;
    for (let i = 0; i < len; i++) { const x = Math.exp(-((i - m) * (i - m)) / (2 * sd * sd)); w.push(x); nm += x; }
    for (let t = len - 1; t < v.length; t++) { let s = 0; for (let i = 0; i < len; i++) s += v[t - i] * w[len - 1 - i]; o[t] = s / nm; }
    return o;
}
export function algox(b       , len        , off        , sig        , shorts        )         {
    const n = b.length; const R         = { lines: [], marks: [] }; if (n < len + 2) return R;
    const ac = almaS(b.map(x => x[4]), len, off, sig), ao = almaS(b.map(x => x[1]), len, off, sig);
    for (let i = len; i < n; i++) {
        if (ac[i] > ao[i] && ac[i - 1] <= ao[i - 1]) R.marks .push({ i, dir: 1, text: 'LE', color: '#26a69a', tip: 'ALGOX long entry: ALMA(close) crossed above ALMA(open). Fills next bar open.' });
        if (shorts > 0 && ac[i] < ao[i] && ac[i - 1] >= ao[i - 1]) R.marks .push({ i, dir: -1, text: 'SE', color: '#ef5350', tip: 'ALGOX short entry: ALMA(close) crossed below ALMA(open). Fills next bar open.' });
    }
    R.lines.push({ name: 'ALMA close', v: ac, color: '#26a69a', w: 1.2 }, { name: 'ALMA open', v: ao, color: '#ef5350', w: 1.2 });
    R.fill = { a: 0, b: 1, up: 'rgba(38,166,154,0.12)', down: 'rgba(239,83,80,0.12)' };
    return R;
}
export function utBot(b       , a        , c        , ha        )         {
    const n = b.length; const xATR = atr(b, c); const nz = (x        ) => (isn(x) ? 0 : x);
    let src          ;
    if (ha > 0) { src = arr(n); let hao = NA, hac = NA; for (let i = 0; i < n; i++) { const cl = (b[i][1] + b[i][2] + b[i][3] + b[i][4]) / 4; hao = i === 0 ? (b[i][1] + b[i][4]) / 2 : (hao + hac) / 2; hac = cl; src[i] = cl; } }
    else src = b.map(x => x[4]);
    const stop = arr(n), pos = new Array        (n).fill(0), buy            = [], sell            = [];
    for (let i = 0; i < n; i++) {
        const nl = a * xATR[i]; const p1 = i ? nz(stop[i - 1]) : 0; const s = src[i], s1 = i ? src[i - 1] : NA;
        stop[i] = s > p1 && s1 > p1 ? Math.max(p1, s - nl) : s < p1 && s1 < p1 ? Math.min(p1, s + nl) : s > p1 ? s - nl : s + nl;
        pos[i] = s1 < p1 && s > p1 ? 1 : s1 > p1 && s < p1 ? -1 : i ? pos[i - 1] : 0;
        const st = stop[i], st1 = i ? stop[i - 1] : NA;
        const above = i > 0 && s > st && s1 <= st1, below = i > 0 && st > s && st1 <= s1; // crossover(ema(src,1)=src, stop)
        buy[i] = s > st && above; sell[i] = s < st && below;
    }
    const barCol = src.map((s, i) => (s > stop[i] ? '#00c853' : s < stop[i] ? '#ff1744' : ''));
    const cols = pos.map((x, i) => (isn(stop[i]) ? '' : x === 1 ? '#00c853' : x === -1 ? '#ff1744' : '#2962ff'));
    const marks                                                              = [];
    for (let i = 0; i < n; i++) { if (buy[i]) marks.push({ i, dir: 1, text: 'Buy', color: '#00c853' }); if (sell[i]) marks.push({ i, dir: -1, text: 'Sell', color: '#ff1744' }); }
    return { marks, barCol, lines: [{ name: 'UT trailing stop', v: stop, color: '#2962ff', w: 1.5, cols }] };
}

// ---- PSAR + Range Filter Pro (port of 'PSAR+RF Pro' Pine v6 strategy: Type 1, Close, Average Change x2.618, EMA14, smooth EMA27, mode Both) ----
export function psarRfPro(b       , mult        ) {
    const n = b.length; const c = b.map(x => x[4]); const sar = psar(b, 0.02, 0.2);
    const emaSeed = (x          , k        ) => { const o = arr(x.length); let e = NA; const a = 2 / (k + 1); for (let i = 0; i < x.length; i++) { if (isn(x[i])) continue; e = isn(e) ? x[i] : e + (x[i] - e) * a; o[i] = e; } return o; };
    const ch = c.map((x, i) => (i ? Math.abs(x - c[i - 1]) : NA)); const ac = emaSeed(ch, 14); const r = emaSeed(ac.map(x => (isn(x) ? NA : x * mult)), 27);
    const filt = arr(n), hi = arr(n), lo = arr(n); const fdir = new Array        (n).fill(0); let prev = c[0]; let fd = 0;
    for (let i = 0; i < n; i++) { let f = prev; const rr = r[i]; if (!isn(rr)) { if (c[i] - rr > prev) f = c[i] - rr; if (c[i] + rr < prev) f = c[i] + rr; } filt[i] = f; hi[i] = isn(rr) ? NA : f + rr; lo[i] = isn(rr) ? NA : f - rr; if (i > 0) fd = f > prev ? 1 : f < prev ? -1 : fd; fdir[i] = fd; prev = f; }
    const dir = sar.map((x, i) => (isn(x) ? 0 : x < c[i] ? 1 : -1));
    const buys           = [], exits           = []; let inPos = false; let ep = 0; const trades                                          = [];
    for (let i = 1; i < n; i++) { if (!dir[i] || !dir[i - 1]) continue;
        const pb = dir[i] === 1 && dir[i - 1] === -1, ps = dir[i] === -1 && dir[i - 1] === 1, rb = fdir[i] === 1 && fdir[i - 1] === -1, rs = fdir[i] === -1 && fdir[i - 1] === 1;
        if (!inPos && dir[i] === 1 && fdir[i] === 1 && (pb || rb)) { inPos = true; ep = c[i]; buys.push(i); }
        else if (inPos && (ps || rs)) { inPos = false; exits.push(i); trades.push({ i: buys[buys.length - 1], j: i, ret: (c[i] / ep - 1) * 100 }); } }
    return { sar, dir, filt, hi, lo, fdir, buys, exits, trades, open: inPos };
}

// ---- LyroRS LMAs library (MPL-2.0, (c) LyroRS): dynamic MAs that start on bar 0 with length = min(L, bar_index+1). Ported from the public library source. ----
const lmD = (L        , t        ) => Math.min(Math.round(L), t + 1);
function lmSma(x          , L        ) { return x.map((_, t) => { const l = lmD(L, t); let s = 0, c = 0; for (let i = 0; i < l; i++) { const v = x[t - i]; if (!isn(v)) { s += v; c++; } } return c ? s / c : NA; }); }
function lmEma(x          , L        ) { const o = arr(x.length); let e = NA; for (let t = 0; t < x.length; t++) { const l = lmD(L, t), al = 2 / (l + 1); if (isn(e) && t >= l - 1) e = x[t]; if (t >= l - 1 && !isn(x[t]) === false) { /* src na: keep */ } else if (t >= l - 1) e = (x[t] - e) * al + e; o[t] = e; } return o; }
function lmWmaAt(x          , L        , t        ) { const l = lmD(L, t); let ws = 0, nf = 0; for (let i = 0; i < l; i++) { const v = x[t - i]; if (!isn(v)) { const w = l - i; ws += v * w; nf += w; } } return nf > 0 ? ws / nf : NA; }
function lmWma(x          , L        ) { return x.map((_, t) => lmWmaAt(x, L, t)); }
function lmLsmaAt(x          , L        , off        , t        ) { const l = lmD(L, t); let sxy = 0, sx = 0, sy = 0, sx2 = 0, c = 0; for (let i = 0; i < l; i++) { const y = x[t - i]; if (!isn(y)) { sxy += i * y; sx += i; sy += y; sx2 += i * i; c++; } } if (!c) return NA; const sl = (c * sxy - sx * sy) / (c * sx2 - sx * sx); const ic = (sy - sl * sx) / c; const r = sl * (off - 1) + ic; return isFinite(r) ? r : NA; }
function lmLsma(x          , L        , off        ) { return x.map((_, t) => lmLsmaAt(x, L, off, t)); }
export function lmaApply(type        , b       , x          , v          , L        )           {
    const n = x.length;
    switch (type) {
        case 1: return lmSma(x, L);
        case 2: return lmEma(x, L);
        case 3: return lmWma(x, L);
        case 4: { return x.map((_, t) => { const l = lmD(L, t); let sp = 0, sv = 0; for (let i = 0; i < l; i++) { sp += x[t - i] * v[t - i]; sv += v[t - i]; } return sv > 0 ? sp / sv : NA; }); }
        case 5: { const e = lmEma(x, L), d = lmEma(e, L); return e.map((q, i) => 2 * q - d[i]); }
        case 6: { const e1 = lmEma(x, L), e2 = lmEma(e1, L), e3 = lmEma(e2, L); return e1.map((q, i) => 3 * (q - e2[i]) + e3[i]); }
        case 7: { const o = arr(n); let r = NA; for (let t = 0; t < n; t++) { const l = lmD(L, t); r = isn(r) ? x[t] : (r * (l - 1) + x[t]) / l; o[t] = r; } return o; }
        case 8: { const inner = arr(n); for (let t = 0; t < n; t++) { const l = lmD(L, t); inner[t] = 2 * lmWmaAt(x, Math.round(l / 2), t) - lmWmaAt(x, l, t); } return inner.map((_, t) => lmWmaAt(inner, Math.round(Math.sqrt(lmD(L, t))), t)); }
        case 9: return lmLsma(x, L, 0);
        case 10: { const o = arr(n); const sm = lmSma(x, L); for (let t = 0; t < n; t++) { const l = lmD(L, t); const p = t > 0 ? o[t - 1] : NA; o[t] = isn(p) ? sm[t] : (x[t] - p) * (1 / l) + p; } return o; }
        case 11: { return x.map((_, t) => { const l = lmD(L, t); const m = 0, s = l / 20; let al = 0, nm = 0; for (let i = 0; i < l; i++) { const y = x[t - i]; if (!isn(y)) { const w = Math.exp(-Math.pow(i - m, 2) / (2 * s * s)); nm += w; al += y * w; } } return nm > 0 ? al / nm : NA; }); }
        case 12: { const a = lmLsma(x, L, 0), c2 = lmLsma(a, L, 0); return a.map((q, i) => q + (q - c2[i])); }
        case 13: { const H = b.map(q => q[2]), Lo = b.map(q => q[3]); const o = arr(n); let f = NA;
            for (let t = 0; t < n; t++) { const N = lmD(L, t); let hi = -Infinity, lo = Infinity; for (let i = 0; i < N; i++) { if (t - i >= 0) { hi = Math.max(hi, H[t - i]); lo = Math.min(lo, Lo[t - i]); } } const N3 = (hi - lo) / N; const h2 = N / 2; const hv = (k        ) => (t - k >= 0 ? H[t - k] : NA), lv = (k        ) => (t - k >= 0 ? Lo[t - k] : NA);
                let HH = H[t], LL = Lo[t]; for (let c = 0; c <= h2 - 1; c++) { const a = hv(c), d = lv(c); if (!isn(a) && a > HH) HH = a; if (!isn(d) && d < LL) LL = d; } const N1 = (HH - LL) / h2;
                HH = hv(Math.trunc(h2)); LL = lv(Math.trunc(h2)); for (let c = Math.trunc(h2); c <= N - 1; c++) { const a = hv(c), d = lv(c); if (!isn(a) && (isn(HH) || a > HH)) HH = a; if (!isn(d) && (isn(LL) || d < LL)) LL = d; } const N2 = (HH - LL) / h2;
                let Dm = 0; if (N1 > 0 && N2 > 0 && N3 > 0) Dm = (Math.log(N1 + N2) - Math.log(N3)) / Math.log(2); let al = Math.exp(-4.6 * (Dm - 1)); al = Math.max(Math.min(al, 1), 0.01);
                f = isn(f) ? x[t] : al * x[t] + (1 - al) * f; o[t] = f; } return o; }
        case 14: { const o = arr(n); const fs = 2 / 3, ss = 2 / 31; for (let t = 0; t < n; t++) { const l = lmD(L, t); const dir = t - l >= 0 ? Math.abs(x[t] - x[t - l]) : NA; let vol = 0; for (let i = 0; i < l; i++) { vol += t - i - 1 >= 0 ? Math.abs(x[t - i] - x[t - i - 1]) : NA; } const er = vol !== 0 ? dir / vol : 0; const sc = Math.pow(er * (fs - ss) + ss, 2); const pk = t > 0 && !isn(o[t - 1]) ? o[t - 1] : 0; o[t] = pk + sc * (x[t] - pk); } return o; }
        case 15: { const beta = 0.45 * (L - 1) / (0.45 * (L - 1) + 2), al = beta * beta; const o = arr(n); let p0 = 0, p1 = 0; for (let t = 0; t < n; t++) { const e0 = (1 - al) * x[t] + al * p0; const e1 = (x[t] - e0) * (1 - beta) + beta * p1; o[t] = e0 + 0 * e1; p0 = e0; p1 = e1; } return o; }
        default: { const vf = 0.5; let e = lmEma(x, L); const es = [e]; for (let k = 1; k < 6; k++) { e = lmEma(e, L); es.push(e); } const c1 = -vf * vf * vf, c2 = 3 * vf * vf + 3 * vf * vf * vf, c3 = -6 * vf * vf - 3 * vf - 3 * vf * vf * vf, c4 = 1 + 3 * vf + vf * vf * vf + 3 * vf * vf; return x.map((_, i) => c1 * es[5][i] + c2 * es[4][i] + c3 * es[3][i] + c4 * es[2][i]); }
    }
}

// ---- Volume MAs Oscillator | Lyro RS (port of the Pine source; default EMA 30 only, Trend mode, custom palette #00ff00/#ff0000; band 27, smoothing 0.8, x1.8 / x-0.85) ----
export function volMaOsc(b       , len        , bl        , bs        , pbm        , nbm        , mt = 2) {
    const n = b.length; const src = b.map(x => x[4]); const vol = b.map(x => x[5]);
    const emaS = (x          , k        ) => { const o = arr(n); let e = NA; const a = 2 / (k + 1); for (let i = 0; i < n; i++) { if (isn(x[i])) continue; e = isn(e) ? x[i] : a * x[i] + (1 - a) * e; o[i] = e; } return o; };
    void emaS; const mt2 = Math.min(16, Math.max(1, Math.round(mt))); const maS = mt2 === 4 ? lmaApply(4, b, src, vol, len) : (() => { const a = lmaApply(mt2, b, src.map((x, i) => x * vol[i]), vol, len), d = lmaApply(mt2, b, vol, vol, len); return a.map((x, i) => (isn(x) || !d[i] ? NA : x / d[i])); })();
    const pd = maS.map((m, i) => (isn(m) || !m ? NA : ((src[i] - m) / m) * 100));
    const up = arr(n), lo = arr(n), sig = new Array        (n).fill(0); let U = 0, Lw = 0, sg = 0;
    for (let i = 0; i < n; i++) { let sd = NA; if (i >= bl - 1) { let m = 0, ok = true; for (let j = i - bl + 1; j <= i; j++) { if (isn(pd[j])) { ok = false; break; } m += pd[j]; } if (ok) { m /= bl; let v = 0; for (let j = i - bl + 1; j <= i; j++) v += (pd[j] - m) * (pd[j] - m); sd = Math.sqrt(v / bl); } }
        if (!isn(sd)) { U = sd * pbm * bs + U * (1 - bs); Lw = sd * nbm * bs + Lw * (1 - bs); up[i] = U; lo[i] = Lw; if (pd[i] > U) sg = 1; if (pd[i] < Lw) sg = -1; } sig[i] = sg; }
    return { pd, up, lo, sig };
}

// ---- Order Blocks & Breaker Blocks [LuxAlgo] (exact port of the open-source Pine v5, CC BY-NC-SA 4.0, (c) LuxAlgo) ----
export function obbbCalc(b       , len        , showBull        , showBear        , useBody        , showLbl        )         {
    const n = b.length; const R         = { lines: [], boxes: [], segs: [], marks: [] }; if (n < len + 2) return R;
    const H = b.map(x => x[2]), L = b.map(x => x[3]), C = b.map(x => x[4]), O = b.map(x => x[1]);
    const mx = b.map((x, i) => useBody ? Math.max(C[i], O[i]) : H[i]);
    const mn = b.map((x, i) => useBody ? Math.min(C[i], O[i]) : L[i]);
                                                                                            
    const bulls       = [], bears       = [];
    let os = 0, topY = NA, topX = -1, topXed = false, btmY = NA, btmX = -1, btmXed = false;
    let prevOs = 0;
    let prevBullConf = 0, prevBearConf = 0;
    for (let t = 0; t < n; t++) {
        // swings(len): os = 0 if high[len] > highest(len), 1 if low[len] < lowest(len)
        if (t - len >= 0) { let upper = -Infinity, lower = Infinity; for (let j = t - len + 1; j <= t; j++) { if (H[j] > upper) upper = H[j]; if (L[j] < lower) lower = L[j]; }
            if (H[t - len] > upper) os = 0; else if (L[t - len] < lower) os = 1; }
        if (os === 0 && prevOs !== 0) { topY = H[t - len]; topX = t - len; topXed = false; }
        if (os === 1 && prevOs !== 1) { btmY = L[t - len]; btmX = t - len; btmXed = false; }
        prevOs = os;
        // Bullish OB: swing high crossed by close -> OB is the lowest-low bar between swing and cross
        if (!isn(topY) && C[t] > topY && !topXed) { topXed = true;
            let minima = mx[t - 1], maxima = mn[t - 1], loc = t - 1;
            for (let off = 1; off <= (t - topX) - 1; off++) { const i = t - off; const m2 = Math.min(mn[i], minima); if (m2 === mn[i]) { maxima = mx[i]; loc = i; } minima = m2; }
            bulls.unshift({ top: maxima, btm: minima, loc, breaker: false, breakLoc: -1 }); }
        let bullConf = 0;
        for (let i = bulls.length - 1; i >= 0; i--) { const el = bulls[i]; if (!el.breaker) { if (Math.min(C[t], O[t]) < el.btm) { el.breaker = true; el.breakLoc = t; } } else { if (C[t] > el.top) bulls.splice(i, 1); else if (i < showBull && topY < el.top && topY > el.btm && !isn(topY)) bullConf = 1; } }
        if (showLbl && bullConf > prevBullConf) R.marks .push({ i: topX, dir: -1, text: '\u25BC', color: '#ff5d00' }); prevBullConf = bullConf;
        // Bearish OB: swing low crossed by close -> OB is the highest-high bar between swing and cross
        if (!isn(btmY) && C[t] < btmY && !btmXed) { btmXed = true;
            let minima = mx[t - 1], maxima = mn[t - 1], loc = t - 1;
            for (let off = 1; off <= (t - btmX) - 1; off++) { const i = t - off; const m2 = Math.max(mx[i], maxima); if (m2 === mx[i]) { minima = mn[i]; loc = i; } maxima = m2; }
            bears.unshift({ top: maxima, btm: minima, loc, breaker: false, breakLoc: -1 }); }
        let bearConf = 0;
        for (let i = bears.length - 1; i >= 0; i--) { const el = bears[i]; if (!el.breaker) { if (Math.max(C[t], O[t]) > el.top) { el.breaker = true; el.breakLoc = t; } } else { if (C[t] < el.btm) bears.splice(i, 1); else if (i < showBear && btmY > el.btm && btmY < el.top && !isn(btmY)) bearConf = 1; } }
        if (showLbl && bearConf > prevBearConf) R.marks .push({ i: btmX, dir: 1, text: '\u25B2', color: '#2157f3' }); prevBearConf = bearConf;
    }
    const last = n - 1;
    const draw = (el    , css        , brk        ) => { const x2 = el.breaker ? el.breakLoc : last;
        if (el.breaker) { R.boxes .push({ a: el.loc, b: x2, lo: el.btm, hi: el.top, fill: css, border: css.replace('0.2', '0.9') });
            R.boxes .push({ a: x2, b: last, lo: el.btm, hi: el.top, fill: brk, dash: true });
            R.segs .push({ a: el.loc, b: x2, v: el.top, color: css.replace('0.2', '1'), w: 1.2 }, { a: el.loc, b: x2, v: el.btm, color: css.replace('0.2', '1'), w: 1.2 });
            R.segs .push({ a: x2, b: last, v: el.top, color: brk.replace('0.2', '1'), w: 1.2, dash: true }, { a: x2, b: last, v: el.btm, color: brk.replace('0.2', '1'), w: 1.2, dash: true }); }
        else { R.boxes .push({ a: el.loc, b: last, lo: el.btm, hi: el.top, fill: css });
            R.segs .push({ a: el.loc, b: last, v: el.top, color: css.replace('0.2', '1'), w: 1.2 }, { a: el.loc, b: last, v: el.btm, color: css.replace('0.2', '1'), w: 1.2 }); } };
    bulls.slice(0, Math.max(0, showBull)).forEach(el => draw(el, 'rgba(33,87,243,0.2)', 'rgba(255,17,0,0.2)'));
    bears.slice(0, Math.max(0, showBear)).forEach(el => draw(el, 'rgba(255,93,0,0.2)', 'rgba(12,181,26,0.2)'));
    R.legend = [['rgba(33,87,243,0.9)', 'Bullish OB'], ['rgba(255,93,0,0.9)', 'Bearish OB'], ['rgba(255,17,0,0.9)', 'Bullish break (now bearish breaker)'], ['rgba(12,181,26,0.9)', 'Bearish break (now bullish breaker)']];
    return R;
}

// ---- Volume Flow Indicator [LazyBear] - exact port of his favorited Pine v2 script ----
export function vfiCalc(b       , length        , coef        , vcoef        , sigLen        , smooth        )         {
    const n = b.length; const R         = { lines: [] }; if (n < length + 35) return R;
    const C = b.map(x => x[4]), V = b.map(x => x[5]);
    const typ = b.map(x => (x[2] + x[3] + x[4]) / 3);
    const inter = arr(n); for (let i = 1; i < n; i++) inter[i] = Math.log(typ[i]) - Math.log(typ[i - 1]);
    const vinter = stdev(inter, 30); // Pine v2 stdev = population, same as ours
    const smaV = sma(V, length); // vave uses [1] offset below
    const vfi = arr(n);
    for (let i = length + 1; i < n; i++) {
        const cutoff = coef * vinter[i] * C[i];
        const vave = smaV[i - 1]; if (isn(vave) || vave === 0) continue;
        const vmax = vave * vcoef;
        let s = 0;
        for (let j = i - length + 1; j <= i; j++) { const vc = Math.min(V[j], vmax); const mf = typ[j] - typ[j - 1]; s += mf > cutoff ? vc : mf < -cutoff ? -vc : 0; }
        vfi[i] = s / vave;
    }
    if (smooth >= 1) { const sm = sma(vfi.map(x => isn(x) ? 0 : x), 3); for (let i = 0; i < n; i++) if (!isn(vfi[i])) vfi[i] = sm[i]; }
    // Pine v2 ema: alpha=2/(n+1), seeded with first valid value (not SMA seed like v5)
    const vfima = arr(n); const a = 2 / (sigLen + 1); let started = false;
    for (let i = 0; i < n; i++) { if (isn(vfi[i])) continue; vfima[i] = !started ? vfi[i] : a * vfi[i] + (1 - a) * vfima[i - 1]; started = true; }
    R.lines.push({ name: 'VFI', v: vfi, color: '#22ab00', w: 2 }, { name: 'EMA(VFI)', v: vfima, color: '#ff9800', w: 1.3 });
    R.levels = [0];
    R.legend = [['#22ab00', 'VFI: above 0 = volume flowing in'], ['#ff9800', 'EMA ' + sigLen + ' of VFI (signal)']];
    return R;
}

// ---- Zero-Lag ATR Trend [BackQuant] - exact port of the MPL-2.0 Pine v6 source (© BackQuant, https://mozilla.org/MPL/2.0/) ----
export function zlatrCalc(b       , len        , maT        , atrLen        , atrMult        , plotAtr        , showRibbon        , showSigs        )         {
    const n = b.length; const R         = { lines: [] }; if (n < len * 3 + atrLen * 3) return R;
    const L = Math.max(1, Math.round(len)), AL = Math.max(1, Math.round(atrLen));
    const maF = (v          , l        ) => maT === 1 ? ema(v, l) : maT === 2 ? sma(v, l) : maT === 3 ? rma(v, l) : maT === 4 ? wma(v, l) : maT === 5 ? dema(v, l) : hma(v, l);
    const zlma = (v          , l        ) => { const base = maF(v, l); const b2 = maF(base, l); return v.map((_, i) => isn(base[i]) || isn(b2[i]) ? NA : 2 * base[i] - b2[i]); };
    const C = b.map(x => x[4]);
    const z = zlma(C, L);
    const atrZL = zlma(trueRange(b), AL);
    const upper = z.map((x, i) => x + atrZL[i] * atrMult), lower = z.map((x, i) => x - atrZL[i] * atrMult);
    const out = arr(n); const trend           = new Array(n).fill(''); let cur = '';
    for (let i = 0; i < n; i++) {
        if (isn(z[i]) || isn(atrZL[i])) continue;
        let o = isn(out[i - 1]) ? z[i] : out[i - 1];
        if (lower[i] > o) o = lower[i];
        if (upper[i] < o) o = upper[i];
        out[i] = o;
        const longSig = i > 1 && !isn(out[i - 2]) && o > out[i - 1] && out[i - 1] <= out[i - 2];
        const shortSig = i > 1 && !isn(out[i - 2]) && o < out[i - 1] && out[i - 1] >= out[i - 2];
        if (longSig) cur = 'up'; if (shortSig) cur = 'dn';
        trend[i] = cur;
        if (showSigs >= 1 && ((longSig && (i < 2 || trend[i - 1] !== 'up')) || (shortSig && (i < 2 || trend[i - 1] !== 'dn'))))
            (R.marks = R.marks || []).push({ i, dir: longSig ? 1 : -1, text: longSig ? '𝕃' : '𝕊', color: longSig ? '#00c853' : '#e53935', tip: longSig ? 'ZL-ATR trend flipped up' : 'ZL-ATR trend flipped down' });
    }
    const colOf = (t        ) => t === 'up' ? '#00ff00' : t === 'dn' ? '#ff0000' : 'rgba(140,150,170,0.6)';
    const cloud = sma(out, 12);
    R.lines.push({ name: 'ZL ATR Trend', v: plotAtr >= 1 ? out : arr(n), color: '#00ff00', w: 2, cols: trend.map(colOf) }, { name: 'Cloud', v: cloud, color: 'rgba(0,0,0,0)', w: 1 });
    if (showRibbon >= 1) R.fills = [{ a: 0, b: 1, up: 'rgba(0,255,0,0)', down: 'rgba(0,255,0,0)', cols: trend.map(t => t === 'up' ? 'rgba(0,255,0,0.45)' : t === 'dn' ? 'rgba(255,0,0,0.45)' : 'rgba(0,0,0,0)') }];
    R.legend = [['#00ff00', 'ZL-ATR trailing line - uptrend'], ['#ff0000', 'downtrend'], ['#9fb2c8', 'ribbon = distance to 12-bar mean of the line'], ['#00c853', '𝕃 flip up / 𝕊 flip down']];
    return R;
}

// ---- Waddah Attar Explosion V3 [NHK] - exact port of his favorited Pine v5 script ----
export function waeCalc(b       , sens        , fast        , slow        , chLen        , mult        , dzMult        , showDz        )         {
    const n = b.length; const R         = { lines: [] }; if (n < slow + 105) return R;
    const C = b.map(x => x[4]);
    const eF = ema(C, Math.round(fast)), eS = ema(C, Math.round(slow));
    const macd = C.map((_, i) => eF[i] - eS[i]);
    const basis = sma(C, Math.round(chLen)), dev = stdev(C, Math.round(chLen));
    const tr = trueRange(b); const dz = rma(tr, 100).map(x => x * dzMult);
    const t1 = arr(n), e1 = arr(n), up = arr(n), dn = arr(n), upC           = new Array(n), dnC           = new Array(n);
    for (let i = 1; i < n; i++) {
        t1[i] = (macd[i] - macd[i - 1]) * sens;
        e1[i] = 2 * mult * dev[i]; // BB upper - lower = 2*mult*stdev
        up[i] = t1[i] >= 0 ? t1[i] : 0; dn[i] = t1[i] < 0 ? t1[i] : 0;
        upC[i] = up[i] < (up[i - 1] || 0) ? '#80daeb' : '#00b7eb';
        dnC[i] = dn[i] < (dn[i - 1] || 0) ? '#ff0090' : '#f984e5';
    }
    const neg = e1.map(x => -x);
    R.lines.push({ name: 'Up', v: up, color: '#00b7eb', style: 'hist', cols: upC, base: 0 }, { name: 'Down', v: dn, color: '#f984e5', style: 'hist', cols: dnC, base: 0 }, { name: '+Explosion', v: e1, color: '#00ff00', w: 2 }, { name: '-Explosion', v: neg, color: '#ff0000', w: 2 });
    if (showDz >= 1) { R.lines.push({ name: '+DZ', v: dz, color: 'rgba(0,0,255,0.25)', w: 1 }, { name: '-DZ', v: dz.map(x => -x), color: 'rgba(0,0,255,0.25)', w: 1 }); }
    R.legend = [['#00b7eb', 'Up power (bright = rising)'], ['#ff0090', 'Down power (bright = falling)'], ['#00ff00', 'Explosion line (BB width) - signal only above it'], ['rgba(0,0,255,0.5)', 'Dead zone: ignore moves inside']];
    return R;
}

// ---- SMC (Smart Money Concepts) from standard public definitions. Approximation: not a copy of any closed script. ----
                                                                                           
export function smcStructure(b       , len        ) {
    const n = b.length; const ev          = []; const trend = new Array        (n).fill(0); let tr = 0;
    let hP = NA, hI = -1, hX = true, lP = NA, lI = -1, lX = true; const piv                                          = [];
    const swH = arr(n), swL = arr(n);
    for (let t = 0; t < n; t++) {
        const c = t - len; if (c >= len) { let ph = true, pl = true; for (let j = c - len; j <= c + len; j++) { if (j === c) continue; if (b[j][2] >= b[c][2]) ph = false; if (b[j][3] <= b[c][3]) pl = false; } if (ph) { hP = b[c][2]; hI = c; hX = false; piv.push({ i: c, hi: true, p: hP }); } if (pl) { lP = b[c][3]; lI = c; lX = false; piv.push({ i: c, hi: false, p: lP }); } }
        if (!hX && b[t][4] > hP) { ev.push({ kind: tr === -1 ? 'CHoCH' : 'BOS', dir: 1, pi: hI, bi: t, price: hP }); tr = 1; hX = true; }
        if (!lX && b[t][4] < lP) { ev.push({ kind: tr === 1 ? 'CHoCH' : 'BOS', dir: -1, pi: lI, bi: t, price: lP }); tr = -1; lX = true; }
        trend[t] = tr; }
    return { ev, trend, piv };
}
export function smcCalc(b       , sl        , il        , fl          )         {
    const n = b.length; const last = n - 1; const R         = { lines: [], boxes: [], segs: [], panel: [] }; if (n < sl * 2 + 5) return R;
    const sw = smcStructure(b, sl); const it = smcStructure(b, il); const at = atr(b, 14); const GR = '#26a69a', RD = '#ef5350';
    const [showOB, showZ, showInt, showPanel, showLiq, showFvg] = fl;
    const cap = (e         , k        ) => e.slice(Math.max(0, e.length - k));
    cap(sw.ev, 40).forEach(e => R.segs .push({ a: e.pi, b: e.bi, v: e.price, color: e.dir === 1 ? GR : RD, w: 1.3, text: e.kind }));
    if (showInt) cap(it.ev, 40).forEach(e => R.segs .push({ a: e.pi, b: e.bi, v: e.price, color: e.dir === 1 ? 'rgba(38,166,154,0.8)' : 'rgba(239,83,80,0.8)', w: 1, dash: true, text: e.kind === 'CHoCH' ? 'iCHoCH' : 'iBOS' }));
    // supply / demand zones (order blocks) from swing breaks: ranked by score, fresh vs tested, extended to the right until mitigated
    let act0                                   = [];
    if (showOB) { const zs                                                                                                                             = []; const vavg = (i        ) => { let s2 = 0, c = 0; for (let j = Math.max(0, i - 20); j < i; j++) { s2 += b[j][5]; c++; } return c ? s2 / c : 1; };
        cap(sw.ev, 40).forEach(e => { let k = -1; for (let j = e.pi; j < e.bi; j++) { if (k < 0 || (e.dir === 1 ? b[j][3] < b[k][3] : b[j][2] > b[k][2])) k = j; } if (k < 0) return; const lo = b[k][3], hi = b[k][2]; let end = last, tested = 0, inz = false;
            for (let j = e.bi + 1; j < n; j++) { if (e.dir === 1 ? b[j][4] < lo : b[j][4] > hi) { end = j; break; } const touch = e.dir === 1 ? b[j][3] <= hi : b[j][2] >= lo; if (touch && !inz) tested++; inz = touch; }
            let vs = 0; for (let j = k; j <= e.bi; j++) vs += b[j][5]; const volR = vs / (e.bi - k + 1) / (vavg(k) || 1); const imp = Math.abs(b[e.bi][4] - b[k][4]) / (at[k] || 1);
            if (!isn(at[k]) && hi - lo > at[k] * 3.5) return; // Flux Charts: skip zones taller than 3.5x ATR - they are not tradeable OBs
            let v3 = 0; for (let j = k; j <= Math.min(k + 2, last); j++) v3 += b[j][5]; // Flux: 3-bar formation volume
            const score = Math.round(100 * (0.35 * Math.min(1, volR / 2) + 0.35 * Math.min(1, imp / 5) + 0.15 * (tested === 0 ? 1 : tested === 1 ? 0.5 : 0) + 0.15 * (e.kind === 'CHoCH' ? 1 : 0.5)));
            zs.push({ dir: e.dir, k, lo, hi, end, tested, score, kind: e.kind, v3 }); });
        act0 = zs.filter(z => z.end === last).slice(-12);
        // Flux Charts combineOBs: same-direction active zones that overlap in price merge into one stronger zone
        const mg              = [];
        act0.sort((x2, y2) => x2.k - y2.k).forEach(z => { const m = mg[mg.length - 1]; if (m && m.dir === z.dir && z.lo <= m.hi && m.lo <= z.hi) { m.lo = Math.min(m.lo, z.lo); m.hi = Math.max(m.hi, z.hi); m.k = Math.min(m.k, z.k); m.v3 += z.v3; m.score = Math.min(100, Math.max(m.score, z.score) + 8); m.tested = Math.max(m.tested, z.tested); m.kind += '+'; } else mg.push({ ...z }); });
        act0 = mg;
        const act = act0; const dead = zs.filter(z => z.end !== last).slice(-3); const top = act.reduce((m2, z) => (!m2 || z.score > m2.score ? z : m2), null                        );
        const vTot                         = {}; act.forEach(z => { vTot[z.dir] = (vTot[z.dir] || 0) + z.v3; }); // BigBeluga: volume share of same-direction active OBs
        [...dead, ...act].forEach(z => { const isAct = z.end === last; const str = z.score >= 70 ? 'Strong' : z.score >= 45 ? 'Medium' : 'Weak'; const isTop = z === top; const bull = z.dir === 1; const base = bull ? '38,166,154' : '239,83,80'; const k0 = 0.45 + 0.55 * z.score / 100;
            const badge = !isAct ? 'BREAKER' : z.tested ? 'TESTED x' + z.tested : 'FRESH'; const bcol = !isAct ? '#9aa0a6' : z.tested ? '#f5b300' : '#7CFC9A';
            R.boxes .push({ a: z.k, b: z.end, lo: z.lo, hi: z.hi, fill: 'rgba(' + base + ',0.1)', accent: base, grad: true, ga0: isAct ? (isTop ? 0.46 : 0.32) * k0 + 0.04 : 0.1, ga1: isAct ? 0.05 : 0.02, hatch: !isAct, mid: isAct, border: 'rgba(' + base + ',' + (isAct ? 0.8 : 0.3) + ')', bw: isTop ? 2 : 1, dash: !isAct, bold: isTop,
                chip: (isTop ? '\u2605 ' : '') + (bull ? 'DEMAND OB ' : 'SUPPLY OB ') + z.score + ' ' + str + (isAct && vTot[z.dir] ? ' \u00b7 ' + Math.round(100 * z.v3 / vTot[z.dir]) + '%vol' : ''), badge, bcol }); }); }
    // HTF key zones: same swing-break method on weekly bars (Sun-Thu weeks) built from the loaded bars; top 3 active, drawn dashed
    const showHtf = fl[6] === undefined ? 1 : fl[6];
    if (showOB && showHtf) { const wk = (d        ) => { const x = new Date(d.slice(0, 10) + 'T00:00:00Z'); return Math.floor((x.getTime() / 86400000 - x.getUTCDay() + 4) / 7); };
        const wkB        = []; const dStart           = []; let kk = -1e18;
        for (let i2 = 0; i2 < n; i2++) { const k2 = wk(b[i2][0]); if (k2 !== kk) { wkB.push([b[i2][0], b[i2][1], b[i2][2], b[i2][3], b[i2][4], b[i2][5]]       ); dStart.push(i2); kk = k2; } else { const w = wkB[wkB.length - 1]; w[0] = b[i2][0]; w[2] = Math.max(w[2], b[i2][2]); w[3] = Math.min(w[3], b[i2][3]); w[4] = b[i2][4]; w[5] += b[i2][5]; } }
        if (wkB.length >= sl * 2 + 10 && wkB.length * 3 <= n) { const wn = wkB.length, wlast = wn - 1; const wsw = smcStructure(wkB, sl); const wat = atr(wkB, 14);
            const wzs                                                                                                                 = [];
            const wvavg = (i2        ) => { let s2 = 0, c = 0; for (let j = Math.max(0, i2 - 20); j < i2; j++) { s2 += wkB[j][5]; c++; } return c ? s2 / c : 1; };
            cap(wsw.ev, 30).forEach(e => { let k = -1; for (let j = e.pi; j < e.bi; j++) { if (k < 0 || (e.dir === 1 ? wkB[j][3] < wkB[k][3] : wkB[j][2] > wkB[k][2])) k = j; } if (k < 0) return; const lo = wkB[k][3], hi = wkB[k][2]; let end = wlast, tested = 0, inz = false;
                for (let j = e.bi + 1; j < wn; j++) { if (e.dir === 1 ? wkB[j][4] < lo : wkB[j][4] > hi) { end = j; break; } const touch = e.dir === 1 ? wkB[j][3] <= hi : wkB[j][2] >= lo; if (touch && !inz) tested++; inz = touch; }
                let vs = 0; for (let j = k; j <= e.bi; j++) vs += wkB[j][5]; const volR = vs / (e.bi - k + 1) / (wvavg(k) || 1); const imp = Math.abs(wkB[e.bi][4] - wkB[k][4]) / (wat[k] || 1);
                const score = Math.round(100 * (0.35 * Math.min(1, volR / 2) + 0.35 * Math.min(1, imp / 5) + 0.15 * (tested === 0 ? 1 : tested === 1 ? 0.5 : 0) + 0.15 * (e.kind === 'CHoCH' ? 1 : 0.5)));
                wzs.push({ dir: e.dir, k, lo, hi, end, tested, score, kind: e.kind }); });
            wzs.filter(z => z.end === wlast).sort((x2, y2) => y2.score - x2.score).slice(0, 3).forEach(z => { const bull = z.dir === 1; const base = bull ? '13,124,113' : '153,27,27';
                R.boxes .push({ a: dStart[z.k], b: last, lo: z.lo, hi: z.hi, fill: 'rgba(' + base + ',0.05)', accent: base, border: 'rgba(' + base + ',0.85)', bw: 1.5, dash: true, chip: 'HTF ' + (bull ? 'DEMAND ' : 'SUPPLY ') + z.score, badge: z.tested ? 'TESTED' : 'KEY ZONE', bcol: '#ffd54a' }); }); } }
    if (showOB) { const dS = act0.filter(z => z.dir === 1).reduce((x, z) => x + z.score, 0), sS = act0.filter(z => z.dir === -1).reduce((x, z) => x + z.score, 0); let up = 0, dn = 0; for (let j = Math.max(0, n - 30); j < n; j++) { if (b[j][4] >= b[j][1]) up += b[j][5]; else dn += b[j][5]; } const bp = Math.round(100 * (0.6 * (dS + sS ? dS / (dS + sS) : 0.5) + 0.4 * (up + dn ? up / (up + dn) : 0.5))); R.meter = { bull: bp, note: 'demand ' + dS + ' vs supply ' + sS + ' · vol ' + Math.round(100 * up / (up + dn || 1)) + '% up' }; }
    if (showOB) R.legend = [['rgba(38,166,154,0.9)', 'Demand zone (bullish order block)'], ['rgba(239,83,80,0.9)', 'Supply zone (bearish order block)'], ['#f5b300', '★ strongest active zone (score 0-100)'], ['#999', 'dashed faded = breaker (mitigated) · zones merge when they overlap · %vol = share of same-side volume'], ['#00bcd4', 'Strong/Weak High-Low · OTE gold band'], ['#7c2d12', 'dark dashed = HTF (weekly) key zone']];
    // strong / weak high-low and protected level, premium/discount with OTE
    const tr = sw.trend[last]; const ph = sw.piv.filter(p => p.hi), pl = sw.piv.filter(p => !p.hi);
    if (ph.length && pl.length) { const H = ph[ph.length - 1], Lw = pl[pl.length - 1]; const top = Math.max(H.p, ...b.slice(Math.max(H.i, Lw.i)).map(x => x[2])), bot = Math.min(Lw.p, ...b.slice(Math.max(H.i, Lw.i)).map(x => x[3])); const st = Math.min(H.i, Lw.i);
        R.segs .push({ a: H.i, b: last, v: H.p, color: '#ff9800', w: 1.2, text: tr === -1 ? 'Strong High' : 'Weak High', right: true }); R.segs .push({ a: Lw.i, b: last, v: Lw.p, color: '#00bcd4', w: 1.2, text: tr === 1 ? 'Strong Low' : 'Weak Low', right: true, below: true });
        if (tr === 1) R.segs .push({ a: Lw.i, b: last, v: Lw.p, color: '#ffb300', w: 1, dash: true, text: 'Prot. Low', right: true, below: true }); if (tr === -1) R.segs .push({ a: H.i, b: last, v: H.p, color: '#ffb300', w: 1, dash: true, text: 'Prot. High', right: true });
        if (showZ && top > bot) { const rng = top - bot, eq = bot + rng / 2; R.boxes .push({ a: st, b: last, lo: eq, hi: top, fill: 'rgba(239,83,80,0.035)' }, { a: st, b: last, lo: bot, hi: eq, fill: 'rgba(38,166,154,0.035)' });
            const o1 = tr === -1 ? top - rng * 0.618 : bot + rng * 0.618, o2 = tr === -1 ? top - rng * 0.786 : bot + rng * 0.786; R.boxes .push({ a: st, b: last, lo: Math.min(o1, o2), hi: Math.max(o1, o2), fill: 'rgba(255,193,7,0.22)', text: 'OTE', tcol: '#8a6d00' });
            R.segs .push({ a: st, b: last, v: eq, color: 'rgba(120,120,140,0.8)', dash: true, text: 'EQ 50%' });
            const cl = b[last][4], pos = (cl - bot) / rng; const zone = pos > 0.55 ? 'Premium' : pos < 0.45 ? 'Discount' : 'Equilibrium'; const inO = cl >= Math.min(o1, o2) && cl <= Math.max(o1, o2);
            if (showPanel) R.panel = [['SMC (approx.)', '', '#fff'], ['Swing', tr === 1 ? 'Bullish ▲' : tr === -1 ? 'Bearish ▼' : '-', tr === 1 ? GR : tr === -1 ? RD : '#aaa'], ['Internal', it.trend[last] === 1 ? 'Bullish ▲' : it.trend[last] === -1 ? 'Bearish ▼' : '-', it.trend[last] === 1 ? GR : it.trend[last] === -1 ? RD : '#aaa'], ['Zone', zone, zone === 'Discount' ? GR : zone === 'Premium' ? RD : '#ccc'], ['OTE', inO ? 'In zone' : '-', inO ? '#ffc107' : '#aaa'], ['ATR(14)', (at[last] || 0).toFixed(3), '#fff'], ['Range', rng.toFixed(2), '#fff'], ['Context', tr === 1 ? 'Bullish Context' : tr === -1 ? 'Bearish Context' : 'Neutral', tr === 1 ? GR : tr === -1 ? RD : '#aaa']]; } }
    // IDM: internal pivot swept after the last swing break
    const le = sw.ev[sw.ev.length - 1]; if (le) { const want = le.dir === 1 ? it.piv.filter(p => !p.hi && p.i > le.bi - 0) : it.piv.filter(p => p.hi && p.i > le.bi - 0); void want; }
    sw.ev.slice(-6).forEach((e, q, arrE) => { const nextBi = arrE[q + 1] ? arrE[q + 1].bi : n; const cand = it.piv.filter(p => (e.dir === 1 ? !p.hi : p.hi) && p.i > e.pi && p.i < nextBi); const pv = cand[0]; if (!pv) return; for (let j = pv.i + il + 1; j < nextBi && j < n; j++) { if (e.dir === 1 ? b[j][3] < pv.p : b[j][2] > pv.p) { R.segs .push({ a: pv.i, b: j, v: pv.p, color: '#78909c', w: 1, text: 'IDM ✓', below: e.dir === 1 }); break; } } });
    if (showFvg) { const fv                               = []; let gmax = 0; for (let i = Math.max(2, n - 160); i < n; i++) { const g1 = b[i][3] - b[i - 2][2], g2 = b[i - 2][3] - b[i][2]; if (g1 > gmax) gmax = g1; if (g2 > gmax) gmax = g2; }
        for (let i = Math.max(2, n - 160); i < n; i++) { const mn = (at[i] || 0) * 0.5; const g1 = b[i][3] - b[i - 2][2], g2 = b[i - 2][3] - b[i][2]; const al = (g        ) => (0.06 + 0.16 * (gmax > 0 ? g / gmax : 0)).toFixed(2); // BigBeluga: intensity scales with relative gap size
            if (g1 > mn) { let ok = true; for (let j = i + 1; j < n; j++) if (b[j][4] < b[i - 2][2]) { ok = false; break; } if (ok) fv.push({ a: i - 2, b: last, lo: b[i - 2][2], hi: b[i][3], fill: 'rgba(20,190,148,' + al(g1) + ')', border: 'rgba(20,190,148,0.4)', text: (100 * g1 / b[i][4]).toFixed(1) + '%', tcol: '#0d8a6d' }); } else if (g2 > mn) { let ok = true; for (let j = i + 1; j < n; j++) if (b[j][4] > b[i - 2][3]) { ok = false; break; } if (ok) fv.push({ a: i - 2, b: last, lo: b[i][2], hi: b[i - 2][3], fill: 'rgba(194,25,25,' + al(g2) + ')', border: 'rgba(194,25,25,0.4)', text: '-' + (100 * g2 / b[i][4]).toFixed(1) + '%', tcol: '#a11' }); } } R.boxes .push(...fv.slice(-5)); }
    if (showLiq) { const lp = smcStructure(b, 5).piv; const hs = lp.filter(p => p.hi), ls = lp.filter(p => !p.hi); const tol = (i        ) => (at[i] || 0) * 0.1;
        const eq = (arrP           , hi         ) => { for (let q = Math.max(1, arrP.length - 12); q < arrP.length; q++) { const a1 = arrP[q - 1], a2 = arrP[q]; if (Math.abs(a1.p - a2.p) <= tol(a2.i)) { let br = false; for (let j = a1.i + 1; j <= a2.i + 5 && j < n; j++) if (hi ? b[j][4] > Math.max(a1.p, a2.p) : b[j][4] < Math.min(a1.p, a2.p)) { br = true; break; } if (!br) R.segs .push({ a: a1.i, b: a2.i, v: (a1.p + a2.p) / 2, color: '#ab47bc', w: 1, dash: true, text: hi ? 'EQH' : 'EQL', below: !hi }); } } };
        eq(hs, true); eq(ls, false);
        const swp = (arrP           , hi         ) => { arrP.slice(-10).forEach(p => { for (let j = p.i + 6; j < n; j++) { if (hi ? b[j][4] > p.p : b[j][4] < p.p) break; if (hi ? (b[j][2] > p.p && b[j][4] < p.p) : (b[j][3] < p.p && b[j][4] > p.p)) { R.segs .push({ a: p.i, b: j, v: p.p, color: '#ec407a', w: 1, text: hi ? 'Sweep ▼' : 'Sweep ▲', below: !hi }); break; } } }); };
        swp(hs, true); swp(ls, false); }
    return R;
}
export const DESC                         = {
    algox: 'ALMA(الإغلاق) × ALMA(الافتتاح) · أخضر فوق = شراء (LE) · الأحمر = بيع (SE) · نواة الاستراتيجية فقط، بدون سلم الأهداف/الوقف',
    ictob: 'بلوكات أوردر (ICT) بعد كسر الهيكل · أزرق = صاعد، أحمر = هابط · W = البلوك نجح بعد إعادة الاختبار، X = اتكسر · جدول نسبة النجاح · بدون الذكاء الاصطناعي (تقريب)',
    apex: 'سحابة ترند HMA(55) ± 1.5×ATR · أخضر = صاعد، أحمر = هابط · BUY/SELL عند قلب الترند مع فلتر الحجم · مناطق Supply/Demand من القمم والقيعان (آخر 5)',
    rf: 'أخضر = صاعد · أحمر = هابط',
    zlatr: 'خط ترند متتابع بدون تأخير (ZLMA على HMA + نطاق ATR صفري التأخير ×1.7) · أخضر = صاعد، أحمر = هابط · الشريط يوضح ابتعاد الخط عن متوسطه · 𝕃/𝕊 لحظة الانعكاس',
    wae: 'أعمدة قوة الترند (سماوي صاعد / وردي هابط، الفاتح = يضعف) · خط الانفجار الأخضر/الأحمر = عرض بولينجر: الإشارة تعتمد فوق الخط فقط · النطاق الأزرق = منطقة ميتة تجاهلها · نفس إعدادات NHK',
    vfi: 'تدفق الحجم التراكمي: فوق الصفر = سيولة داخلة، تحت الصفر = خارجة · الخط البرتقالي = إشارة EMA · نفس معادلة LazyBear بالظبط',
    pac: 'هيكل السوق BOS/CHoCH (داخلي متقطّع / سوينج متصل) · أوردر بلوك حجمي مع نسبة الحجم وخط المنتصف ونشاط الشراء/البيع · FVG · مناطق Premium/Equilibrium/Discount وStrong/Weak High/Low · بنفس إعداداتك على TradingView',
    lnl: 'شموع ملوّنة بالاتجاه (أخضر/أحمر/رمادي) · خط الترند EMA13 · خطّا وقف منقّطان وسحابة · خط HTF الأسبوعي (تخميني لوضع Auto)',
    combo: 'خط Range Filter (أخضر صاعد/أحمر هابط) · خط LNL · خلفية خضراء = داخل صفقة · BUY/SELL',
    utbot: 'خط وقف ATR متحرك · Buy/Sell عند كسر الخط · الشموع خضراء فوق الخط وحمراء تحته',
    psarrf: 'نقاط PSAR (أزرق صاعد / أصفر هابط) · خط Range Filter (أخضر/وردي) مع نطاقه · الشموع بلون PSAR · BUY لما الاتنين صاعدين مع تقاطع جديد، EXIT لما أي واحد ينقلب',
    volmaosc: 'فرق السعر عن المتوسط المرجّح بالحجم بالنسبة المئوية · نوع المتوسط قابل للاختيار من 16 نوعاً (SMA, EMA, WMA, VWMA, DEMA, TEMA, RMA, HMA, LSMA, SMMA, ALMA, ZLSMA, FRAMA, KAMA, JMA, T3) بنفس مكتبة Lyro RS · الافتراضي EMA · يبدأ من أول شمعة بطول يتدرّج · خطّا نطاق · أخضر فوق النطاق العلوي وأحمر تحت السفلي · Long/Short عند قلب الإشارة · JMA بدون phase وT3 بعامل 0.5 وALMA بإزاحة 0 وsigma 20 كما في الكود الأصلي',
    smc: 'هيكل السوق (BOS/CHoCH) · IDM · بلوكات أوامر بنسبة قوة و%vol (نصيبها من حجم البلوكات النشطة) · البلوكات المتداخلة تندمج · المناطق المكسورة تظهر BREAKER · FVG بكثافة لون حسب حجم الفجوة ونسبتها % · أعلى/أدنى قوي وضعيف · Premium/Discount مع OTE. تقريبي من التعريفات العامة + أفكار Flux Charts وBigBeluga',
    macd4c: 'أعمدة خط MACD بأربع ألوان: فوق الصفر ويزيد = لايم، فوق الصفر ويقل = أخضر، تحت الصفر ويقل = عنابي، تحت الصفر ويزيد = أحمر',
    rsi: 'فوق 70 تشبع شراء · تحت 30 تشبع بيع',
    macd: 'الأعمدة = الزخم',
};
// STRAT 8/9: exhaustive-search winners. Vote of 8 or 9 signals; LONG when votes>=3, flat when <=2. Zero-fee backtest: 8sig OOS +404% (11/15 stocks, wins 2017), 9sig OOS +400% (wins 2017 AND 2023).
// IND70 ports used as exit-confirmation (same maths as the backtest engine ports p_zlts / p_kama; Zero Lag Trend Signals [AlgoAlpha] and Q KAMA Clarity Trend)
function zltsState(b       )           { const n = b.length, o = new Array        (n).fill(0), L = 70, M = 1.2, lag = Math.floor((L - 1) / 2), a = 2 / (L + 1), c = b.map(x => x[4]);
    let e = NaN, atr = 0; const A = new Array        (n).fill(0), Z = new Array        (n).fill(0);
    for (let i = 0; i < n; i++) { const tr = i ? Math.max(b[i][2] - b[i][3], Math.abs(b[i][2] - c[i - 1]), Math.abs(b[i][3] - c[i - 1])) : b[i][2] - b[i][3]; atr = i < L ? (atr * i + tr) / (i + 1) : (atr * (L - 1) + tr) / L; A[i] = atr;
        const v = c[i] + (c[i] - c[Math.max(i - lag, 0)]); e = isNaN(e) ? v : e + a * (v - e); Z[i] = e; }
    let tr = 0; for (let i = 1; i < n; i++) { let hh = 0; for (let j = Math.max(0, i - 3 * L + 1); j <= i; j++) hh = Math.max(hh, A[j]); const vol = hh * M;
        if (c[i] > Z[i] + vol && c[i - 1] <= Z[i - 1] + vol) tr = 1; if (c[i] < Z[i] - vol && c[i - 1] >= Z[i - 1] - vol) tr = -1; o[i] = i > 3 * L / 2 && tr === 1 ? 1 : 0; } return o; }
function kamaState(b       )           { const n = b.length, o = new Array        (n).fill(0), LG = 4, SG = 2, LK = 45, LA = 14, MA = 1.5; const c = b.map(x => x[4]);
    const w           = []; let tw = 0; for (let i = 0; i < LG; i++) { const q = Math.exp(-0.5 * Math.pow((i - (LG - 1) / 2) / SG, 2)); w.push(q); tw += q; }
    const f = c.map((_, i) => { if (i < LG - 1) return c[i]; let s = 0; for (let k = 0; k < LG; k++) s += c[i - k] * w[k]; return s / tw; });
    const ch = f.map((x, i) => i ? Math.abs(x - f[i - 1]) : 0); let vol = 0, kama = f[0], atr = NaN, trend = 0; const fa = 2 / 3, sa = 2 / 31;
    for (let i = 0; i < n; i++) { vol = vol + ch[i] - (i >= LK ? ch[i - LK] : 0); const dir = i >= LK ? Math.abs(f[i] - f[i - LK]) : 0; const er = dir / (vol === 0 ? 1 : vol); const sc = Math.pow(er * (fa - sa) + sa, 2);
        if (i) kama = kama + sc * (f[i] - kama);
        const tr = i ? Math.max(b[i][2] - b[i][3], Math.abs(b[i][2] - c[i - 1]), Math.abs(b[i][3] - c[i - 1])) : b[i][2] - b[i][3]; atr = i < LA ? (isNaN(atr) ? tr : (atr * i + tr) / (i + 1)) : (atr * (LA - 1) + tr) / LA;
        const up = kama + atr * MA, lo = kama - atr * MA; trend = c[i] > up ? 1 : c[i] < lo ? -1 : trend; o[i] = i > LK + 5 && trend === 1 ? 1 : 0; } return o; }
export function stratRes(b       , mode                          , minHold = 0, confirm                )         {
    const nine = mode === 'sig9', four = mode === 'sig4';
    const n = b.length; const c = b.map(x => x[4]); const nzx = (x        ) => (x === undefined || x !== x ? 0 : x);
    const fromMarks = (marks                              ) => { const s = new Array        (n).fill(0); let cur = 0; const m                         = {}; marks.forEach(x => { m[x.i] = x.dir; }); for (let i = 0; i < n; i++) { if (m[i] === 1) cur = 1; else if (m[i] === -1) cur = 0; s[i] = cur; } return s; };
    const f                           = {};
    f.utbot = fromMarks(utBot(b, 1, 10, 0).marks || []);
    f.rsi50 = rsi(c, 14).map(x => nzx(x) > 50 ? 1 : 0);
    const ro = radar(b       , '2012-01-01');
    f.adx20 = ro.adx.map(x => nzx(x) >= 20 ? 1 : 0);
    if (nine) f.rvol = ro.rvol.map(x => nzx(x) >= 1 ? 1 : 0);
    const emaS = (x          , k        ) => { const a = 2 / (k + 1); let e = NaN; return x.map(v => { e = isNaN(e) ? v : a * v + (1 - a) * e; return e; }); };
    const e200a = emaS(c, 200); f.e200 = c.map((x, i) => x > e200a[i] ? 1 : 0);
    const mcd = macd(c, 12, 26, 9); f.macd = mcd.m.map((x, i) => nzx(x) > nzx(mcd.sig[i]) ? 1 : 0);
    if (!nine && !four) { const L = 5; const hl = new Array        (n).fill(NaN), ll = new Array        (n).fill(NaN);
        for (let i = L - 1; i < n; i++) { let h = -Infinity, l = Infinity; for (let j = i - L + 1; j <= i; j++) { h = Math.max(h, b[j][2]); l = Math.min(l, b[j][3]); } hl[i] = h; ll[i] = l; }
        const tr0 = new Array        (n).fill(0); let cur0 = 0;
        for (let i = 0; i < n; i++) { const cc = b[i][4]; if (i >= L * 2 + 1) { const mb = cc > hl[i - 1] && b[i - 1][4] <= hl[i - 2], ms = cc < ll[i - 1] && b[i - 1][4] >= ll[i - 2]; if (mb) cur0 = 1; if (ms) cur0 = -1; } tr0[i] = cur0; }
        f.ictob = tr0.map(x => x === 1 ? 1 : 0); }
    if (!nine && !four) { pacCalc(b, [50, 5, 1, 1, 1, 1, 10, 1, 1, 1, 10, 50, 0, 1, 1, 0, 1, 0]); f.pacsw = pacDbg.sw.map(x => x === 1 ? 1 : 0); }
    { const r = waeCalc(b, 150, 20, 40, 20, 2, 3.7, 1); const L = (nm        ) => r.lines.find(l => l.name === nm) .v; const up = L('Up'), ex = L('+Explosion'), dz = L('+DZ'); f.wae = c.map((_, i) => nzx(up[i]) > 0 && nzx(ex[i]) > nzx(dz[i]) ? 1 : 0); }
    if (nine || four) { const r = vfiCalc(b, 130, 0.2, 2.5, 5, 0); f.vfi = r.lines[0].v.map(x => nzx(x) > 0 ? 1 : 0); }
    if (nine) { const pr = psarRfPro(b, 2.618); const pm                               = []; pr.buys.forEach(i => pm.push({ i, dir: 1 })); pr.trades.forEach(t => pm.push({ i: t.j, dir: -1 })); f.psarrf = fromMarks(pm); }
    const keys = nine ? ['utbot', 'rsi50', 'vfi', 'adx20', 'e200', 'macd', 'rvol', 'wae', 'psarrf'] : four ? ['utbot', 'rsi50', 'vfi', 'adx20'] : ['utbot', 'rsi50', 'adx20', 'e200', 'macd', 'ictob', 'pacsw', 'wae'];
    const EN = four ? 2 : 3, EX = four ? 1 : 2;
    const pos = new Array        (n).fill(0); let cur = 0, held = 0; const marks                               = []; const cf = confirm === 'zl' ? zltsState(b) : confirm === 'kama' ? kamaState(b) : null;
    for (let i = 0; i < n; i++) { let v = 0; for (const k of keys) v += f[k][i];
        if (cur) { held++; let ex = v <= EX && held >= minHold; if (ex && cf && cf[i] === 1 && held < 30) ex = false; if (ex) { cur = 0; marks.push({ i, dir: -1 }); } } else if (v >= EN) { cur = 1; held = 0; marks.push({ i, dir: 1 }); }
        pos[i] = cur; }
    const bg = pos.map(p => p ? 'rgba(0,160,0,0.10)' : '');
    const L = n - 1; let vL = 0; for (const k of keys) vL += f[k][L];
    return { marks, bg, lines: [], tags: [{ i: L, v: c[L], text: (nine ? '9SIG' : four ? '4SIG' : '8SIG') + (minHold ? '-CALM' + (confirm === 'zl' ? '+ZL ' : confirm === 'kama' ? '+KAMA ' : ' ') : ' ') + vL + '/' + keys.length + (pos[L] ? ' LONG' : ' flat'), color: pos[L] ? '#16a34a' : '#808080' }] };
}
export const DEFS        = [
    { key: 'sig8', name: 'STRAT 8-signal vote (enter 3, exit 2)', overlay: true, params: [], calc: b => stratRes(b, 'sig8') },
    { key: 'sig9', name: 'STRAT 9-signal vote (enter 3, exit 2)', overlay: true, params: [], calc: b => stratRes(b, 'sig9') },
    { key: 'sig8c', name: 'STRAT 8-signal CALM (min hold 10 bars: fewer trades)', overlay: true, params: [], calc: b => stratRes(b, 'sig8', 10) },
    { key: 'sig9c', name: 'STRAT 9-signal CALM (min hold 10 bars)', overlay: true, params: [], calc: b => stratRes(b, 'sig9', 10) },
    { key: 'sig4c', name: 'STRAT 4-signal CALM (min hold 10 bars)', overlay: true, params: [], calc: b => stratRes(b, 'sig4', 10) },
    { key: 'sig4x', name: 'STRAT 4-signal CALM + Zero Lag exit-confirm (min hold 10, confirm cap 30 bars)', overlay: true, params: [], calc: b => stratRes(b, 'sig4', 10, 'zl') },
    { key: 'sig4k', name: 'STRAT 4-signal CALM + KAMA exit-confirm (min hold 10, confirm cap 30 bars)', overlay: true, params: [], calc: b => stratRes(b, 'sig4', 10, 'kama') },
    { key: 'sig4', name: 'STRAT 4-signal minimal (UT+RSI+VFI+ADX, enter 2, exit 1)', overlay: true, params: [], calc: b => stratRes(b, 'sig4') },
    { key: 'radar', name: 'EGX Radar V4 Modes (BUY/SELL labels)', overlay: true, params: [], calc: b => radarRes(b) },
    { key: 'rstack', name: 'RADAR · ALL LANES (stacked, like TradingView)', overlay: false, params: [], calc: b => laneStack(b) },
    { key: 'rscore', name: 'RADAR · SCORE', overlay: false, params: [], calc: b => laneScore(b) },
    { key: 'rvol', name: 'RADAR · VOLUME (RVOL)', overlay: false, params: [], calc: b => laneVol(b) },
    { key: 'rmom', name: 'RADAR · MOMENTUM', overlay: false, params: [], calc: b => laneMom(b) },
    { key: 'rtrend', name: 'RADAR · TREND', overlay: false, params: [], calc: b => lanePil(b, 'T') },
    { key: 'rvolat', name: 'RADAR · VOLATILITY', overlay: false, params: [], calc: b => laneVolat(b) },
    { key: 'rstruct', name: 'RADAR · STRUCTURE', overlay: false, params: [], calc: b => lanePil(b, 'S') },
    { key: 'rf', name: 'Range Filter', overlay: true, params: [{ label: 'Period', def: 100 }, { label: 'Mult', def: 4 }], calc: (b, p) => { const r = rangeFilter(b.map(x => x[4]), p[0], p[1]); return { lines: [{ name: 'RF up', v: r.filt.map((x, i) => r.rf[i] === 1 ? x : NA), color: '#3f9b86', w: 2 }, { name: 'RF down', v: r.filt.map((x, i) => r.rf[i] === -1 ? x : NA), color: '#ed313e', w: 2 }] }; } },
    { key: 'lnl', name: 'LNL Trend System', overlay: true, params: [{ label: 'Mode ATR % (60 Tight, 80 Normal, 100 Loose, 120 FOMC)', def: 120 }, { label: 'HTF weekly line (1 on, 0 off)', def: 1 }], calc: (b, p) => lnlSystem(b, p[0], p[1]) },
    { key: 'combo', name: 'COMBO v4', overlay: true, params: [{ label: 'RF period', def: 100 }, { label: 'RF mult', def: 4 }], calc: (b, p) => comboOverlay(b, p[0], p[1]) },
    { key: 'apex', name: 'Apex Trend & Liquidity (DarkPoolCrypto)', overlay: true, params: [{ label: 'MA type (0 EMA,1 SMA,2 HMA,3 RMA)', def: 2 }, { label: 'Trend length', def: 55 }, { label: 'Volatility multiplier', def: 1.5 }, { label: 'Volume filter (1/0)', def: 1 }, { label: 'RSI filter (1/0)', def: 0 }, { label: 'Pivot lookback', def: 10 }], calc: (b, p) => apexTrend(b, p[0], p[1], p[2], p[3], p[4], p[5]) },
    { key: 'ictob', name: 'ICT Order Blocks (Dollar701, no ML)', overlay: true, params: [{ label: 'Swing length', def: 5 }, { label: 'Max blocks per side', def: 4 }, { label: 'Delete on full break (1/0)', def: 1 }], calc: (b, p) => ictOB(b, p[0], p[1], p[2]) },
    { key: 'algox', name: 'ALGOX ALMA cross (core)', overlay: true, params: [{ label: 'Length', def: 50 }, { label: 'Offset', def: 2 }, { label: 'Sigma', def: 5 }, { label: 'Show shorts (1/0)', def: 0 }], calc: (b, p) => algox(b, p[0], p[1], p[2], p[3]) },
    { key: 'utbot', name: 'UT Bot Alerts', overlay: true, params: [{ label: 'Key Value (sensitivity)', def: 1 }, { label: 'ATR Period', def: 10 }, { label: 'Heikin Ashi source (1 on, 0 off)', def: 0 }], calc: (b, p) => utBot(b, p[0], p[1], p[2]) },
    { key: 'sma', name: 'SMA', overlay: true, params: [{ label: 'Length', def: 50 }], calc: (b, p) => ({ lines: [{ name: `SMA ${p[0]}`, v: sma(b.map(x => x[4]), p[0]), color: P[0] }] }) },
    { key: 'ema', name: 'EMA', overlay: true, params: [{ label: 'Length', def: 13 }], calc: (b, p) => ({ lines: [{ name: `EMA ${p[0]}`, v: ema(b.map(x => x[4]), p[0]), color: P[1] }] }) },
    { key: 'wma', name: 'WMA', overlay: true, params: [{ label: 'Length', def: 20 }], calc: (b, p) => ({ lines: [{ name: `WMA ${p[0]}`, v: wma(b.map(x => x[4]), p[0]), color: P[2] }] }) },
    { key: 'hma', name: 'Hull MA', overlay: true, params: [{ label: 'Length', def: 21 }], calc: (b, p) => ({ lines: [{ name: `HMA ${p[0]}`, v: hma(b.map(x => x[4]), p[0]), color: P[3] }] }) },
    { key: 'bb', name: 'Bollinger Bands', overlay: true, params: [{ label: 'Length', def: 20 }, { label: 'Mult', def: 2 }], calc: (b, p) => { const c = b.map(x => x[4]); const m = sma(c, p[0]), s = stdev(c, p[0]); return { lines: [{ name: 'Basis', v: m, color: '#e67e22' }, { name: 'Upper', v: m.map((x, i) => x + p[1] * s[i]), color: '#3b6fd4' }, { name: 'Lower', v: m.map((x, i) => x - p[1] * s[i]), color: '#3b6fd4' }], fill: { a: 1, b: 2, up: 'rgba(59,111,212,0.07)', down: 'rgba(59,111,212,0.07)' } }; } },
    { key: 'kc', name: 'Keltner Channels', overlay: true, params: [{ label: 'Length', def: 20 }, { label: 'Mult', def: 2 }, { label: 'ATR length', def: 10 }], calc: (b, p) => { const m = ema(b.map(x => x[4]), p[0]), a = atr(b, p[2]); return { lines: [{ name: 'Basis', v: m, color: '#e67e22' }, { name: 'Upper', v: m.map((x, i) => x + p[1] * a[i]), color: '#8e44ad' }, { name: 'Lower', v: m.map((x, i) => x - p[1] * a[i]), color: '#8e44ad' }] }; } },
    { key: 'dc', name: 'Donchian Channels', overlay: true, params: [{ label: 'Length', def: 20 }], calc: (b, p) => { const h = highest(b.map(x => x[2]), p[0]), l = lowest(b.map(x => x[3]), p[0]); return { lines: [{ name: 'Upper', v: h, color: '#16a085' }, { name: 'Lower', v: l, color: '#16a085' }, { name: 'Basis', v: h.map((x, i) => (x + l[i]) / 2), color: '#7f8c8d' }] }; } },
    { key: 'st', name: 'Supertrend', overlay: true, params: [{ label: 'ATR length', def: 10 }, { label: 'Factor', def: 3 }], calc: (b, p) => { const s = supertrend(b, p[0], p[1]); return { lines: [{ name: 'Up', v: s.up, color: '#3f9b86', w: 2 }, { name: 'Down', v: s.dn, color: '#ed313e', w: 2 }] }; } },
    { key: 'psar', name: 'Parabolic SAR', overlay: true, params: [{ label: 'Step', def: 0.02 }, { label: 'Max', def: 0.2 }], calc: (b, p) => ({ lines: [{ name: 'SAR', v: psar(b, p[0], p[1]), color: '#2c3e50', style: 'dots' }] }) },
    { key: 'ichi', name: 'Ichimoku Cloud', overlay: true, params: [{ label: 'Conversion', def: 9 }, { label: 'Base', def: 26 }, { label: 'Span B', def: 52 }, { label: 'Displacement', def: 26 }], calc: (b, p) => { const r = ichimoku(b, p[0], p[1], p[2], p[3]); return { lines: [{ name: 'Conversion', v: r.conv, color: '#2962ff' }, { name: 'Base', v: r.base, color: '#b71c1c' }, { name: 'Span A', v: r.sa, color: '#43a047' }, { name: 'Span B', v: r.sb, color: '#e53935' }, { name: 'Lagging', v: r.lag, color: '#7e57c2' }], fill: { a: 2, b: 3, up: 'rgba(67,160,71,0.15)', down: 'rgba(229,57,53,0.15)' } }; } },
    { key: 'rsi', name: 'RSI', overlay: false, params: [{ label: 'Length', def: 14 }], calc: (b, p) => ({ lines: [{ name: `RSI ${p[0]}`, v: rsi(b.map(x => x[4]), p[0]), color: '#7e57c2' }], levels: [30, 50, 70], range: [0, 100] }) },
    { key: 'macd', name: 'MACD', overlay: false, params: [{ label: 'Fast', def: 12 }, { label: 'Slow', def: 26 }, { label: 'Signal', def: 9 }], calc: (b, p) => { const r = macd(b.map(x => x[4]), p[0], p[1], p[2]); return { lines: [{ name: 'Hist', v: r.h, color: '#3f9b86', style: 'hist' }, { name: 'MACD', v: r.m, color: '#2962ff' }, { name: 'Signal', v: r.sig, color: '#ff6d00' }], levels: [0] }; } },
    { key: 'psarrf', name: 'PSAR+RF Pro (exact port)', overlay: true, params: [{ label: 'RF range x', def: 2.618 }], calc: (b, p) => { const r = psarRfPro(b, p[0]); const n = b.length; const BL = '#3388bb', YL = '#fdcc02';
        const marks                               = []; r.buys.forEach(i => marks.push({ i, dir: 1, text: 'BUY', color: '#00c853', tip: 'PSAR + Range Filter both bullish with a fresh flip' })); r.trades.forEach(t => marks.push({ i: t.j, dir: -1, text: 'EXIT\n' + (t.ret >= 0 ? '+' : '') + t.ret.toFixed(1) + '%', color: '#ff9800', tip: 'PSAR or Range Filter turned bearish' }));
        return { marks, barCol: r.dir.map(x => (x === 1 ? BL : x === -1 ? YL : '')), lines: [
            { name: 'RF', v: r.filt, color: '#05ff9b', w: 2.5, cols: r.fdir.map(x => (x === 1 ? '#05ff9b' : x === -1 ? '#ff0583' : '#cccccc')) },
            { name: 'RF high band', v: r.hi, color: 'rgba(0,0,0,0)' }, { name: 'RF low band', v: r.lo, color: 'rgba(0,0,0,0)' },
            { name: 'PSAR bull', v: r.sar.map((x, i) => (r.dir[i] === 1 ? x : NA)), color: BL, style: 'dots' }, { name: 'PSAR bear', v: r.sar.map((x, i) => (r.dir[i] === -1 ? x : NA)), color: YL, style: 'dots' }],
            fills: [{ a: 1, b: 0, up: 'rgba(0,179,107,0.15)', down: 'rgba(0,179,107,0.15)' }, { a: 0, b: 2, up: 'rgba(184,0,93,0.15)', down: 'rgba(184,0,93,0.15)' }] }; } },
    { key: 'volmaosc', name: 'Volume MAs Oscillator [Lyro RS] (all 16 MA types)', overlay: false, params: [{ label: 'MA length', def: 30 }, { label: 'Band length', def: 27 }, { label: 'MA type 1SMA 2EMA 3WMA 4VWMA 5DEMA 6TEMA 7RMA 8HMA 9LSMA 10SMMA 11ALMA 12ZLSMA 13FRAMA 14KAMA 15JMA 16T3', def: 2 }, { label: 'Signal type 1 Trend 2 Reversion 3 Valuation', def: 1 }, { label: 'Palette 1 Classic 2 Mystic 3 Accented 4 Royal', def: 2 }, { label: 'Use custom palette green/red (1/0)', def: 1 }, { label: 'OB/OS signs (1/0)', def: 1 }, { label: 'Trend signs Long/Short (1/0)', def: 1 }, { label: 'Background colour (1/0)', def: 1 }], calc: (b, p) => {
        const r = volMaOsc(b, p[0], p[1], 0.8, 1.8, -0.85, p[2] ?? 2); const n = b.length; const stp = Math.round(p[3] ?? 1);
        const PAL = [['#00E676', '#880E4F'], ['#30FDCF', '#E117B7'], ['#9618F7', '#FF0078'], ['#FFC107', '#673AB7']]; const pi = Math.min(4, Math.max(1, Math.round(p[4] ?? 2))) - 1;
        const UpC = (p[5] ?? 1) > 0 ? '#00ff00' : PAL[pi][0], DnC = (p[5] ?? 1) > 0 ? '#ff0000' : PAL[pi][1];
        const hx = (h        , a        ) => { const v = parseInt(h.slice(1), 16); return 'rgba(' + (v >> 16) + ',' + ((v >> 8) & 255) + ',' + (v & 255) + ',' + a + ')'; };
        const pd = r.pd, up = r.up, lo = r.lo; const rgb = (h        ) => { const v = parseInt(h.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
        const hh = highest(pd.map(x => (isn(x) ? -1e18 : x)), p[1]), ll = lowest(pd.map(x => (isn(x) ? 1e18 : x)), p[1]);
        const pc           = new Array(n).fill(''); const sig           = new Array(n).fill(0); let cc = '', sg = 0;
        for (let i = 0; i < n; i++) { const ok = !isn(pd[i]) && !isn(up[i]);
            if (stp === 1) { if (ok && pd[i] > up[i]) { cc = UpC; sg = 1; } if (ok && pd[i] < lo[i]) { cc = DnC; sg = -1; } }
            else if (stp === 2) { if (ok) { if (pd[i] > up[i]) { cc = DnC; sg = -1; } else if (pd[i] < lo[i]) { cc = UpC; sg = 1; } else { cc = '#808080'; sg = 0; } } }
            else { if (!isn(pd[i]) && hh[i] !== ll[i] && hh[i] > -1e17 && ll[i] < 1e17) { const t = (pd[i] - ll[i]) / (hh[i] - ll[i]); const a = rgb(UpC), d = rgb(DnC); cc = 'rgb(' + Math.round(a[0] + (d[0] - a[0]) * t) + ',' + Math.round(a[1] + (d[1] - a[1]) * t) + ',' + Math.round(a[2] + (d[2] - a[2]) * t) + ')'; } }
            pc[i] = cc; sig[i] = sg; }
        const uB = stp === 2 ? DnC : UpC, lB = stp === 2 ? UpC : DnC;
        const xu = (i        ) => i > 0 && !isn(up[i]) && !isn(up[i - 1]) && pd[i] < up[i] && pd[i - 1] >= up[i - 1], xo = (i        ) => i > 0 && !isn(lo[i]) && !isn(lo[i - 1]) && pd[i] > lo[i] && pd[i - 1] <= lo[i - 1];
        const glyphs                                = [], pbg           = [], marks                               = [];
        for (let i = 0; i < n; i++) { let bg = '';
            if ((p[6] ?? 1) > 0) { if (xu(i)) glyphs.push({ i, v: up[i] + 0.5, ch: '▼', color: DnC }); if (xo(i)) glyphs.push({ i, v: lo[i] - 0.5, ch: '▲', color: UpC }); }
            if ((p[8] ?? 1) > 0) { const ob = (stp === 3 && !isn(up[i]) && pd[i] > up[i]) || (stp === 2 && xu(i)), os = (stp === 3 && !isn(lo[i]) && pd[i] < lo[i]) || (stp === 2 && xo(i)); bg = ob ? hx(DnC, 0.15) : os ? hx(UpC, 0.15) : ''; }
            pbg.push(bg);
            if (stp === 1 && (p[7] ?? 1) > 0 && i > 0) { if (sig[i] > 0 && sig[i - 1] <= 0) marks.push({ i, dir: 1, text: 'Long', color: UpC, tip: 'Volume MAs Oscillator Long (Trend): oscillator crossed above the upper band.' }); if (sig[i] < 0 && sig[i - 1] >= 0) marks.push({ i, dir: -1, text: 'Short', color: DnC, tip: 'Volume MAs Oscillator Short (Trend): oscillator crossed below the lower band.' }); } }
        const cols = pd.map((x, i) => (isn(x) ? '' : pc[i]));
        return { marks, glyphs, pbg, ovbg: pbg, glow: pc, barCol: pc, lines: [{ name: 'Volume MAs Osc', v: pd, color: UpC, w: 2, cols }, { name: 'Upper band', v: up, color: hx(uB, 0.5), w: 1 }, { name: 'Lower band', v: lo, color: hx(lB, 0.5), w: 1 }], levels: [] };
    } },
    { key: 'obbb', name: 'OB & Breaker [LuxAlgo] (exact port)', overlay: true, params: [{ label: 'Swing lookback', def: 10 }, { label: 'Show last bullish OB', def: 3 }, { label: 'Show last bearish OB', def: 3 }, { label: 'Use candle body 1/0', def: 0 }, { label: 'Polarity labels 1/0', def: 0 }], calc: (b, p) => obbbCalc(b, Math.max(3, p[0]), p[1], p[2], p[3], p[4]) },
    { key: 'zlatr', name: 'Zero-Lag ATR Trend [BackQuant] (exact port)', overlay: true, params: [{ label: 'ZLMA length', def: 7 }, { label: 'MA 1EMA 2SMA 3RMA 4WMA 5DEMA 6HMA', def: 6 }, { label: 'ATR period', def: 14 }, { label: 'ATR factor', def: 1.7 }, { label: 'Plot line 1/0', def: 1 }, { label: 'Ribbon 1/0', def: 1 }, { label: 'L/S signals 1/0', def: 1 }], calc: (b, p) => zlatrCalc(b, p[0], p[1], p[2], p[3], p[4], p[5], p[6]) },
    { key: 'wae', name: 'Waddah Attar Explosion V3 [NHK] (exact port)', overlay: false, params: [{ label: 'Sensitivity', def: 150 }, { label: 'FastEMA length', def: 20 }, { label: 'SlowEMA length', def: 40 }, { label: 'BB channel length', def: 20 }, { label: 'BB stdev mult', def: 2 }, { label: 'DeadZone mult', def: 3.7 }, { label: 'Show dead zone 1/0', def: 1 }], calc: (b, p) => waeCalc(b, p[0], p[1], p[2], p[3], p[4], p[5], p[6]) },
    { key: 'vfi', name: 'Volume Flow [LazyBear] (exact port)', overlay: false, params: [{ label: 'VFI length', def: 130 }, { label: 'Coef', def: 0.2 }, { label: 'Max vol cutoff', def: 2.5 }, { label: 'Signal length', def: 5 }, { label: 'Smooth VFI 1/0', def: 0 }], calc: (b, p) => vfiCalc(b, Math.max(2, Math.round(p[0])), p[1], p[2], Math.max(1, Math.round(p[3])), p[4]) },
    { key: 'pac', name: 'Price Action Toolkit [LuxAlgo] (exact port)', overlay: true, params: [{ label: 'Swing lookback', def: 50 }, { label: 'Internal lookback', def: 5 }, { label: 'Dynamic mode 1/0', def: 1 }, { label: 'Internal structure 1/0', def: 1 }, { label: 'Swing structure 1/0', def: 1 }, { label: 'Order blocks 1/0', def: 1 }, { label: 'OB show last', def: 10 }, { label: 'Swing OBs 1/0', def: 1 }, { label: 'Buy/Sell activity 1/0', def: 1 }, { label: 'FVG 1/0', def: 1 }, { label: 'FVG show last', def: 10 }, { label: 'FVG extend bars', def: 50 }, { label: 'EQH/EQL 1/0', def: 0 }, { label: 'High/Low zones 1/0', def: 1 }, { label: 'Swing labels 1/0', def: 1 }, { label: 'Acc/Dist zones 1/0', def: 0 }, { label: 'Zone mode 1=Fast 0=Slow', def: 1 }, { label: 'MTF scanner 1/0', def: 0 }], calc: (b, p) => pacCalc(b, p) },
    { key: 'smc', name: 'SMC structure (approx.)', overlay: true, params: [{ label: 'Swing len', def: 10 }, { label: 'Internal len', def: 3 }, { label: 'Order blocks 1/0', def: 1 }, { label: 'Zones+OTE 1/0', def: 1 }, { label: 'Internal 1/0', def: 1 }, { label: 'Panel 1/0', def: 1 }, { label: 'Liquidity 1/0', def: 1 }, { label: 'FVG 1/0', def: 1 }, { label: 'HTF zones 1/0', def: 1 }], calc: (b, p) => smcCalc(b, Math.max(2, p[0]), Math.max(1, p[1]), [p[2], p[3], p[4], p[5], p[6], p[7], p[8]]) },
    { key: 'macd4c', name: 'MACD 4C (exact port)', overlay: false, params: [{ label: 'Fast', def: 12 }, { label: 'Slow', def: 26 }], calc: (b, p) => { const r = macd(b.map(x => x[4]), p[0], p[1], 9); const m = r.m; const cols = m.map((x, i) => (x !== x || i === 0 || m[i - 1] !== m[i - 1] ? '' : x > 0 ? (x > m[i - 1] ? '#00ff00' : '#008000') : (x < m[i - 1] ? '#800000' : '#ff0000'))); return { lines: [{ name: 'MACD 4C', v: m, color: '#008000', style: 'hist', cols }, { name: 'Zero line', v: konst(b.length, 0), color: '#808080', w: 1 }], levels: [0] }; } },
    { key: 'stoch', name: 'Stochastic', overlay: false, params: [{ label: '%K', def: 14 }, { label: 'Smooth K', def: 3 }, { label: '%D', def: 3 }], calc: (b, p) => { const r = stoch(b, p[0], p[1], p[2]); return { lines: [{ name: '%K', v: r.K, color: '#2962ff' }, { name: '%D', v: r.D, color: '#ff6d00' }], levels: [20, 50, 80], range: [0, 100] }; } },
    { key: 'atr', name: 'ATR', overlay: false, params: [{ label: 'Length', def: 14 }], calc: (b, p) => ({ lines: [{ name: `ATR ${p[0]}`, v: atr(b, p[0]), color: '#b71c1c' }] }) },
    { key: 'adx', name: 'ADX / DI', overlay: false, params: [{ label: 'Length', def: 14 }], calc: (b, p) => { const r = adx(b, p[0]); return { lines: [{ name: 'ADX', v: r.adx, color: '#f23645' }, { name: '+DI', v: r.pdi, color: '#2962ff' }, { name: '-DI', v: r.mdi, color: '#ff6d00' }], levels: [20] }; } },
    { key: 'obv', name: 'OBV', overlay: false, params: [], calc: b => ({ lines: [{ name: 'OBV', v: obv(b), color: '#2962ff' }] }) },
    { key: 'cci', name: 'CCI', overlay: false, params: [{ label: 'Length', def: 20 }], calc: (b, p) => ({ lines: [{ name: `CCI ${p[0]}`, v: cci(b, p[0]), color: '#2962ff' }], levels: [-100, 0, 100] }) },
    { key: 'wr', name: 'Williams %R', overlay: false, params: [{ label: 'Length', def: 14 }], calc: (b, p) => ({ lines: [{ name: `%R ${p[0]}`, v: willr(b, p[0]), color: '#7e57c2' }], levels: [-80, -50, -20], range: [-100, 0] }) },
    { key: 'roc', name: 'ROC', overlay: false, params: [{ label: 'Length', def: 12 }], calc: (b, p) => ({ lines: [{ name: `ROC ${p[0]}`, v: roc(b.map(x => x[4]), p[0]), color: '#2962ff' }], levels: [0] }) },
    { key: 'mfi', name: 'MFI', overlay: false, params: [{ label: 'Length', def: 14 }], calc: (b, p) => ({ lines: [{ name: `MFI ${p[0]}`, v: mfi(b, p[0]), color: '#16a085' }], levels: [20, 50, 80], range: [0, 100] }) },
];
export const DEF_BY_KEY                      = Object.fromEntries(DEFS.map(d => [d.key, d]));
