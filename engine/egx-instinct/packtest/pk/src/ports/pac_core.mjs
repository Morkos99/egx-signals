// LuxAlgo Price Action Toolkit - faithful port from his own 2339-line Pine v5 copy.
// Defaults below = his exact TradingView inputs (read from his chart 2026-12-01):
// Dynamic structure mode, OB show last 10, swing OBs on, buy/sell activity on,
// Filtering None, Mitigation Absolute, Positioning Precise, Hide Overlap Previous,
// FVG on (last 10, extend 50, chart TF), EQH/EQL off, MTF scanner off, H/L zones on.
                                                

const NA = NaN;
const isn = (x        ) => x !== x;

                                                                                                                                                      
const newVOB = ()      => ({ top: [], btm: [], left: [], avg: [], cV: [], wM: [], blVP: [], brVP: [], dir: [] });
const rm = (s     , i        ) => { s.top.splice(i, 1); s.btm.splice(i, 1); s.left.splice(i, 1); s.avg.splice(i, 1); s.cV.splice(i, 1); s.wM.splice(i, 1); s.blVP.splice(i, 1); s.brVP.splice(i, 1); s.dir.splice(i, 1); };

const fmtV = (v        ) => v >= 1e9 ? (Math.round(v / 1e9 * 1000) / 1000) + 'B' : v >= 1e6 ? (Math.round(v / 1e6 * 1000) / 1000) + 'M' : v >= 1e3 ? (Math.round(v / 1e3 * 1000) / 1000) + 'K' : String(Math.round(v));

// Pine hex colors (AA = opacity): structure
const I_UP = 'rgb(32,153,8)', I_DN = 'rgb(179,0,15)', S_UP = 'rgb(66,153,8)', S_DN = 'rgb(196,2,18)';
const dk = (c                          , f        ) => `rgb(${Math.round(c[0] * (1 - f))},${Math.round(c[1] * (1 - f))},${Math.round(c[2] * (1 - f))})`;
const I_UP_D = dk([32, 153, 8], 0.25), I_DN_D = dk([179, 0, 15], 0.25), S_UP_D = dk([66, 153, 8], 0.25), S_DN_D = dk([196, 2, 18], 0.25);
const OB_BULL = 'rgba(4,175,32,0.10)', OB_BEAR = 'rgba(160,2,16,0.10)';
const OB_SW_UP = 'rgba(128,128,128,0.10)', OB_SW_DN = 'rgba(192,192,192,0.10)';
const MET_UP = 'rgba(8,153,56,0.50)', MET_DN = 'rgba(175,0,15,0.50)';
const FVG_UP = 'rgba(0,226,49,0.20)', FVG_DN = 'rgba(151,0,0,0.20)';

export const pacDbg                                 = { it: [], sw: [] };
export const pacCtx                                       = { tf: null };
let lastITrend = 0;
export function pacCalc(b       , prm          )         {
    const n = b.length; const R         = { lines: [], boxes: [], segs: [], marks: [], tags: [] };
    const sLen = Math.max(2, Math.round(prm[0])), iL0 = Math.max(2, Math.round(prm[1]));
    const dynamic = prm[2] >= 1, showInt = prm[3] >= 1, showSw = prm[4] >= 1, obOn = prm[5] >= 1;
    const obNum = Math.max(1, Math.min(10, Math.round(prm[6]))), swOb = prm[7] >= 1, metrics = prm[8] >= 1;
    const fvgOn = prm[9] >= 1, fvgNum = Math.max(1, Math.round(prm[10])), fvgExtend = Math.max(0, Math.round(prm[11]));
    const eqlOn = prm[12] >= 1, hlOn = prm[13] >= 1, swLbl = prm[14] >= 1;
    const mtfOn = prm[17] >= 1;
    const adOn = prm[15] >= 1, adFast = prm[16] === undefined ? true : prm[16] >= 1;
    if (n < 60) return R;
    const O = b.map(x => x[1]), H = b.map(x => x[2]), L = b.map(x => x[3]), C = b.map(x => x[4]), V = b.map(x => x[5]);
    const hl2 = H.map((h, i) => (h + L[i]) / 2), hlcc4 = H.map((h, i) => (O[i] + h + L[i] + C[i]) / 4);

    // Dynamic internal length: vv = zscore(((close-close[iLen])/close[iLen])*100, iLen); |vv|>=1.5 -> iLen=10 (sticky; later branches unreachable in source, ported as-is)
    const iLenA = new Array        (n).fill(iL0);
    let iLen = iL0; const xv = new Array        (n).fill(NA);
    for (let t = 0; t < n; t++) {
        if (dynamic && t - iLen >= 1 && C[t - iLen] !== 0) {
            const x = (C[t] - C[t - iLen]) / C[t - iLen] * 100; xv[t] = x;
            let ok = true, m = 0;
            for (let j = t - iLen + 1; j <= t; j++) { if (isn(xv[j])) { ok = false; break; } m += xv[j]; }
            if (ok) { m /= iLen; let sd = 0; for (let j = t - iLen + 1; j <= t; j++) sd += (xv[j] - m) ** 2; sd = Math.sqrt(sd / iLen);
                if (sd > 0) { const vv = (x - m) / sd; if (vv >= 1.5 || vv <= -1.5) iLen = 10; } }
        }
        iLenA[t] = iLen;
    }

    const pivH = (t        , len        ) => { const c = t - len; if (c < len) return false; for (let j = t - 2 * len; j <= t; j++) { if (j !== c && H[j] >= H[c]) return false; } return true; };
    const pivL = (t        , len        ) => { const c = t - len; if (c < len) return false; for (let j = t - 2 * len; j <= t; j++) { if (j !== c && L[j] <= L[c]) return false; } return true; };

    // structure state (p = active pivot stack cleared on break, l = full history for CHoCH+ compare)
    const upP           = [], upN           = [], upL           = [], dnP           = [], dnN           = [], dnL           = [];
    const supP           = [], supN           = [], supL           = [], sdnP           = [], sdnN           = [], sdnL           = [];
    let itrend = 0, trend = 0, hN = 0, lN = 0, hS = 0, lS = 0;
    pacDbg.it = new Array(n).fill(0); pacDbg.sw = new Array(n).fill(0);

    const vobB = newVOB(), vobS = newVOB(), vobSB = newVOB(), vobSS = newVOB();

                                                                         
    const fvgB        = [], fvgS        = [];
    let prevCB = false, prevCS = false;

    // zhl (Strong/Weak high-low detector), one per length
    const zhlNew = () => ({ out: NA           });
    const zS = zhlNew(), zI = zhlNew();
    const zhl = (z                 , t        , len        )                   => {
        if (t - len < 0) return [0, 0];
        let upper = -Infinity, lower = Infinity;
        for (let j = t - len + 1; j <= t; j++) { if (H[j] > upper) upper = H[j]; if (L[j] < lower) lower = L[j]; }
        const prev = z.out;
        z.out = H[t - len] > upper ? 0 : L[t - len] < lower ? 1 : (isn(prev) ? 0 : prev);
        return [z.out === 0 && prev !== 0 && !isn(prev) ? H[t - len] : 0, z.out === 1 && prev !== 1 && !isn(prev) ? L[t - len] : 0];
    };
    // phl state
    let topy = 0, bottomy = 0, topx = 0, bottomx = 0, tup = H[0], tdn = L[0], tupx = 0, tdnx = 0, uV = NA, dV = NA, prevTup = H[0], prevTdn = L[0];

    // EQH/EQL state
    let eqPt = 0, eqT = 0, eqPb = 0, eqB = 0; let trSum = 0; const trA = new Array        (n).fill(NA);

    for (let t = 0; t < n; t++) {
        const iL = iLenA[t];
        const pIH = pivH(t, iL), pIL = pivL(t, iL), pSH = pivH(t, sLen), pSL = pivL(t, sLen);
        if (pIH) { upP.unshift(H[t - iL]); upL.unshift(H[t - iL]); upN.unshift(t - iL); }
        if (pIL) { dnP.unshift(L[t - iL]); dnL.unshift(L[t - iL]); dnN.unshift(t - iL); }
        if (pSH) { supP.unshift(H[t - sLen]); supL.unshift(H[t - sLen]); supN.unshift(t - sLen); }
        if (pSL) { sdnP.unshift(L[t - sLen]); sdnL.unshift(L[t - sLen]); sdnN.unshift(t - sLen); }
        let bull_ob = false, bear_ob = false, s_bull_ob = false, s_bear_ob = false;

        // internal bullish structure: close crosses over last active internal pivot high
        if (upP.length > 0 && dnL.length > 1 && C[t] > upP[0] && (t === 0 ? -Infinity : C[t - 1]) <= upP[0]) {
            const choch = itrend < 0; const txt = !choch ? 'BOS' : (dnL[0] > dnL[1] ? 'CHoCH+' : 'CHoCH');
            if (showInt) R.segs .push({ a: upN[0], b: t, v: upP[0], color: choch ? I_UP_D : I_UP, dash: true, text: txt });
            bull_ob = true; itrend = 1; upP.length = 0; upN.length = 0;
        }
        // internal bearish
        if (dnP.length > 0 && upL.length > 1 && C[t] < dnP[0] && (t === 0 ? Infinity : C[t - 1]) >= dnP[0]) {
            const choch = itrend > 0; const txt = !choch ? 'BOS' : (upL[0] < upL[1] ? 'CHoCH+' : 'CHoCH');
            if (showInt) R.segs .push({ a: dnN[0], b: t, v: dnP[0], color: choch ? I_DN_D : I_DN, dash: true, text: txt });
            bear_ob = true; itrend = -1; dnP.length = 0; dnN.length = 0;
        }
        // swing bullish
        if (supP.length > 0 && sdnL.length > 1 && C[t] > supP[0] && (t === 0 ? -Infinity : C[t - 1]) <= supP[0]) {
            const choch = trend < 0; const txt = !choch ? 'BOS' : (sdnL[0] > sdnL[1] ? 'CHoCH+' : 'CHoCH');
            if (showSw) R.segs .push({ a: supN[0], b: t, v: supP[0], color: choch ? S_UP_D : S_UP, text: txt, w: 1.6 });
            s_bull_ob = true; trend = 1; supP.length = 0; supN.length = 0;
        }
        // swing bearish
        if (sdnP.length > 0 && supL.length > 1 && C[t] < sdnP[0] && (t === 0 ? Infinity : C[t - 1]) >= sdnP[0]) {
            const choch = trend > 0; const txt = !choch ? 'BOS' : (supL[0] < supL[1] ? 'CHoCH+' : 'CHoCH');
            if (showSw) R.segs .push({ a: sdnN[0], b: t, v: sdnP[0], color: choch ? S_DN_D : S_DN, text: txt, w: 1.6 });
            s_bear_ob = true; trend = -1; sdnP.length = 0; sdnN.length = 0;
        }

        pacDbg.it[t] = itrend; pacDbg.sw[t] = trend;
        // latest pivot bar holders (updated after structure, before OB creation, as in source)
        if (pIH) hN = t - iL; if (pIL) lN = t - iL; if (pSH) hS = t - sLen; if (pSL) lS = t - sLen;

        // volumetric order blocks
        const vobStep = (st     , cdn         , bull         , loc        ) => {
            if (cdn && t - loc >= 1) {
                let kMin = 0, kMax = 0, mn = Infinity, mx = -Infinity;
                for (let off = 0; off <= t - loc - 1; off++) { if (L[t - off] < mn) { mn = L[t - off]; kMin = off; } if (H[t - off] > mx) { mx = H[t - off]; kMax = off; } }
                const iU = kMin + 1, iD = kMax + 1; // source quirk: ref bar is one older than the extreme bar
                const rU = t - iU, rD = t - iD;
                if (rU >= 0 && rD >= 0) {
                    const rb = bull ? rU : rD;
                    const dir = C[rb] > O[rb] ? 1 : -1;
                    let top = bull ? hl2[rU] : mx, btm = bull ? mn : hl2[rD];
                    const left = bull ? t - kMin : t - kMax;
                    let avg = (top + btm) / 2; const cV = V[rb];
                    if (bull) { if (avg < Math.min(C[rU], O[rU]) && top > hlcc4[rU]) { top = avg; avg = (top + btm) / 2; } }
                    else { if (avg > (C[rU] < O[rU] ? O[rD] : C[rD]) && btm < hlcc4[rD]) { btm = avg; avg = (top + btm) / 2; } }
                    st.top.unshift(top); st.btm.unshift(btm); st.left.unshift(left); st.avg.unshift(avg); st.cV.unshift(cV); st.dir.unshift(dir); st.wM.unshift(1); st.blVP.unshift(0); st.brVP.unshift(0);
                    if (st.avg.length > 1) { const ov = bull ? st.btm[0] < st.top[1] : st.top[0] > st.btm[1]; if (ov) rm(st, 0); } // Hide Overlap, method Previous
                }
            }
            for (let i = st.avg.length - 1; i >= 0; i--) { if (bull ? C[t] < st.btm[i] : C[t] > st.top[i]) rm(st, i); } // mitigation Absolute
            if (metrics) for (let i = 0; i < st.avg.length; i++) {
                if (st.dir[i] === 1) { if (st.wM[i] === 3) { st.brVP[i]++; st.wM[i] = 1; } else { st.blVP[i]++; st.wM[i]++; } }
                else { if (st.wM[i] === 3) { st.blVP[i]++; st.wM[i] = 1; } else { st.brVP[i]++; st.wM[i]++; } }
            }
        };
        if (obOn) { vobStep(vobB, bull_ob, true, hN); vobStep(vobS, bear_ob, false, lN); if (swOb) { vobStep(vobSB, s_bull_ob, true, hS); vobStep(vobSS, s_bear_ob, false, lS); } }

        // FVG (chart TF): bull gap low > high[2]; bear gap high < low[2]; create one bar after detection
        if (fvgOn) {
            const cB = t >= 2 && L[t] > H[t - 2], cS = t >= 2 && H[t] < L[t - 2];
            if (prevCB && t >= 3) fvgB.unshift({ top: L[t - 1], btm: H[t - 3], left: t - 2, right: t + fvgExtend });
            if (prevCS && t >= 3) fvgS.unshift({ top: L[t - 3], btm: H[t - 1], left: t - 2, right: t + fvgExtend });
            prevCB = cB; prevCS = cS;
            for (let i = fvgB.length - 1; i >= 0; i--) if (C[t] < fvgB[i].btm) fvgB.splice(i, 1);
            for (let i = fvgS.length - 1; i >= 0; i--) if (C[t] > fvgS[i].top) fvgS.splice(i, 1);
        }

        // Strong/Weak high-low state
        const [top, btm] = zhl(zS, t, sLen); zhl(zI, t, iL);
        if (top) { if (swLbl) R.tags .push({ i: t - sLen, v: top, text: top > topy ? 'HH' : 'HL', color: '#da0707' }); topy = top; topx = t - sLen; tup = top; tupx = t - sLen; }
        if (btm) { if (swLbl) R.tags .push({ i: t - sLen, v: btm, text: btm > bottomy ? 'LH' : 'LL', color: '#55bb02' }); bottomy = btm; bottomx = t - sLen; tdn = btm; tdnx = t - sLen; }
        if (H[t] > tup) { tup = H[t]; tupx = t; }
        uV = tup !== prevTup ? V[t] : uV; prevTup = tup;
        if (L[t] < tdn) { tdn = L[t]; tdnx = t; }
        dV = tdn !== prevTdn ? V[t] : dV; prevTdn = tdn;

        // EQH/EQL: consecutive 1-bar pivots within 0.1*ATR(200)
        if (eqlOn) {
            const tr = t === 0 ? H[0] - L[0] : Math.max(H[t] - L[t], Math.abs(H[t] - C[t - 1]), Math.abs(L[t] - C[t - 1]));
            trSum += tr; if (t >= 200) trSum -= 0; // placeholder, computed below
            trA[t] = tr;
            if (t >= 2) {
                const atr200 = t >= 200 ? (() => { let s = 0; for (let j = t - 199; j <= t; j++) s += trA[j]; return s / 200; })() : NA;
                const isPH = H[t - 1] > H[t - 2] && H[t - 1] > H[t], isPL = L[t - 1] < L[t - 2] && L[t - 1] < L[t];
                if (isPH) { if (!isn(atr200) && eqT > 0 && Math.max(H[t - 1], eqPt) < Math.min(H[t - 1], eqPt) + atr200 * 0.1) { R.segs .push({ a: eqT, b: t - 1, v: H[t - 1], color: I_DN, dash: true, text: 'EQH' }); } eqPt = H[t - 1]; eqT = t - 1; }
                if (isPL) { if (!isn(atr200) && eqB > 0 && Math.min(L[t - 1], eqPb) > Math.max(L[t - 1], eqPb) - atr200 * 0.1) { R.segs .push({ a: eqB, b: t - 1, v: L[t - 1], color: I_UP, dash: true, text: 'EQL' }); } eqPb = L[t - 1]; eqB = t - 1; }
            }
        }
    }

    const last = n - 1;
    // Premium / Equilibrium / Discount zones + Strong/Weak lines (barstate.islast block)
    if (hlOn && tupx !== tdnx || hlOn) {
        const zl = Math.max(topx, bottomx);
        if (hlOn && tup > tdn && (tupx > 0 || tdnx > 0)) {
            R.boxes .push({ a: zl, b: last, hi: tup, lo: 0.95 * tup + 0.05 * tdn, fill: 'rgba(218,7,7,0.30)', text: 'Premium', tcol: '#da0707' });
            R.boxes .push({ a: zl, b: last, hi: 0.525 * tup + 0.475 * tdn, lo: 0.525 * tdn + 0.475 * tup, fill: 'rgba(128,128,128,0.30)' });
            R.boxes .push({ a: zl, b: last, hi: 0.95 * tdn + 0.05 * tup, lo: tdn, fill: 'rgba(85,187,2,0.30)', text: 'Discount', tcol: '#55bb02' });
            const uvd = (!isn(uV) && !isn(dV) && uV + dV > 0) ? (uV + dV) : NA;
            const dTop = isn(uvd) ? 0 : Math.round(Math.abs(uV / uvd) * 100), dBtm = isn(uvd) ? 0 : Math.round(Math.abs(dV / uvd) * 100);
            R.segs .push({ a: tupx, b: last, v: tup, color: 'rgba(218,7,7,0.9)', w: 1.2, right: true, text: (trend < 0 ? 'Strong High' : 'Weak High') + (isn(uV) ? '' : ' | ' + fmtV(uV) + ' (' + dTop + '%)') });
            R.segs .push({ a: tdnx, b: last, v: tdn, color: 'rgba(85,187,2,0.9)', w: 1.2, right: true, below: true, text: (trend > 0 ? 'Strong Low' : 'Weak Low') + (isn(uvd) ? '' : ' | ' + fmtV(trend > 0 ? dV : uV) + ' (' + dBtm + '%)') });
            const eq = (tup + tdn) / 2;
            R.segs .push({ a: Math.min(topx, bottomx), b: last, v: eq, color: 'rgba(128,128,128,0.9)', w: 1, right: true, text: 'Equilibrium (' + Math.round(Math.abs((eq - C[last]) / C[last]) * 100) + '%)' });
        }
    }

    // Order blocks (internal then swing), then FVGs on top
    const drawVOBs = (st     , fill        , txtCol        , border         ) => {
        const m = Math.min(obNum, st.avg.length); if (!m) return;
        let tV = 0; for (let j = 0; j < m; j++) tV += st.cV[j];
        for (let i = 0; i < m; i++) {
            const share = tV > 0 ? Math.floor(st.cV[i] / tV * 100) : 0;
            R.boxes .push({ a: st.left[i], b: last, lo: st.btm[i], hi: st.top[i], fill, border, text: fmtV(st.cV[i]) + ' (' + share + '%)', tcol: txtCol });
            R.segs .push({ a: st.left[i], b: last, v: st.avg[i], color: txtCol, dash: true, w: 1 });
            if (metrics) {
                R.boxes .push({ a: st.left[i], b: Math.min(last - 1, st.left[i] + st.blVP[i]), lo: st.avg[i], hi: st.top[i], fill: MET_UP });
                R.boxes .push({ a: st.left[i], b: Math.min(last - 1, st.left[i] + st.brVP[i]), lo: st.btm[i], hi: st.avg[i], fill: MET_DN });
            }
        }
    };
    if (obOn) { drawVOBs(vobB, OB_BULL, 'rgb(4,175,32)'); drawVOBs(vobS, OB_BEAR, 'rgb(160,2,16)'); if (swOb) { drawVOBs(vobSB, OB_SW_UP, 'rgb(128,128,128)', 'rgba(128,128,128,0.9)'); drawVOBs(vobSS, OB_SW_DN, 'rgb(160,160,160)', 'rgba(192,192,192,0.9)'); } }
    if (fvgOn) {
        fvgB.slice(0, fvgNum).forEach(f => { R.boxes .push({ a: f.left, b: f.right, lo: f.btm, hi: f.top, fill: FVG_UP }); R.segs .push({ a: f.left, b: f.right, v: (f.top + f.btm) / 2, color: 'rgba(0,226,49,0.55)', w: 1 }); });
        fvgS.slice(0, fvgNum).forEach(f => { R.boxes .push({ a: f.left, b: f.right, lo: f.btm, hi: f.top, fill: FVG_DN }); R.segs .push({ a: f.left, b: f.right, v: (f.top + f.btm) / 2, color: 'rgba(151,0,0,0.55)', w: 1 }); });
    }

    // Accumulation / Distribution zones (drawZone in the source): internal pivots alternate; Fast = 4 pivots, Slow = 6
    if (adOn) {
        let z                                        = [];
        const ACC = 'rgba(8,153,129,0.40)', DIST = 'rgba(242,54,69,0.40)', ACCL = 'rgb(8,153,129)', DISTL = 'rgb(242,54,69)';
        for (let t = 0; t < n; t++) {
            const il = iLenA[t];
            if (pivH(t, il)) z.unshift({ c: 1, p: H[t - il], t: t - il });
            if (pivL(t, il)) z.unshift({ c: -1, p: L[t - il], t: t - il });
            if (z.length > 1 && z[0].c === z[1].c) z = [];
            if (z.length > 8) z.length = 8;
            const draw = (k        , bull         , top        , bot        ) => {
                R.boxes .push({ a: z[k].t, b: z[0].t, hi: top, lo: bot, fill: bull ? ACC : DIST, text: bull ? 'Accumulation' : 'Distribution', tcol: bull ? ACCL : DISTL });
                for (let i = k; i > 0; i--) R.segs .push({ a: z[i].t, b: z[i - 1].t, v: z[i].p, v2: z[i - 1].p, color: bull ? ACCL : DISTL, w: 2 });
                z = [];
            };
            if (adFast) {
                if (z.length > 3 && z[0].c === -1 && z[1].c === 1 && z[2].c === -1 && z[3].c === 1 && z[0].p > z[2].p && z[1].p < z[3].p) draw(3, true, z[3].p, z[2].p);
                if (z.length > 3 && z[0].c === 1 && z[1].c === -1 && z[2].c === 1 && z[3].c === -1 && z[0].p < z[2].p && z[1].p > z[3].p) draw(3, false, z[2].p, z[3].p);
            } else {
                if (z.length > 5 && z[0].c === -1 && z[1].c === 1 && z[2].c === -1 && z[3].c === 1 && z[4].c === -1 && z[5].c === 1 && z[0].p > z[2].p && z[2].p > z[4].p && z[1].p < z[3].p && z[3].p < z[5].p) draw(5, true, z[5].p, z[4].p);
                if (z.length > 5 && z[0].c === 1 && z[1].c === -1 && z[2].c === 1 && z[3].c === -1 && z[4].c === 1 && z[5].c === -1 && z[0].p < z[2].p && z[2].p < z[4].p && z[1].p > z[3].p && z[3].p > z[5].p) draw(5, false, z[5].p, z[4].p);
            }
        }
    }
    R.legend = [[I_UP, 'Internal BOS / CHoCH (dashed)'], [S_UP, 'Swing BOS / CHoCH (solid)'], ['rgba(4,175,32,0.9)', 'Bull volumetric OB'], ['rgba(160,2,16,0.9)', 'Bear volumetric OB'], ['rgba(150,150,150,0.9)', 'Swing OB'], ['rgba(0,226,49,0.7)', 'FVG up'], ['rgba(151,0,0,0.7)', 'FVG down'], ['rgba(218,7,7,0.8)', 'Premium / Strong-Weak High'], ['rgba(85,187,2,0.8)', 'Discount / Strong-Weak Low']];

    lastITrend = itrend;
    // MTF scanner: internal-structure trend (itrend) of the same logic run on 15m / 1H / 4H / 1D bars (source: request.security(structure(true)))
    if (mtfOn && pacCtx.tf) {
        const rows                              = [['MTF Scanner', 'internal trend', '#fff']];
        for (const k of ['15', '1H', '4H', '1D']) {
            const bb = pacCtx.tf[k]; let tr = 0;
            if (bb && bb.length >= 60) { const sv = pacCtx.tf; pacCtx.tf = null; try { pacCalc(bb, [prm[0], prm[1], prm[2], 1, 1, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0]); tr = lastITrend; } finally { pacCtx.tf = sv; } }
            rows.push([k + (bb ? ' (' + bb.length + ' bars)' : ' (no data)'), tr === 1 ? 'BULLISH' : tr === -1 ? 'BEARISH' : '-', tr === 1 ? '#0be3a1' : tr === -1 ? '#ff6b7a' : '#aaa']);
        }
        lastITrend = itrend;
        R.panel = rows; R.panelFull = true;
    }
    return R;
}
