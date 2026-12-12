// #54 Market Structure Oscillator [LuxAlgo] - port of msOSC.
// Three swing-structure oscillators (short / intermediate / long, weights 1 / 3 / 2), each a normalised
// 0-100 reading of the close inside the running range since the last structure break, sma(4) smoothed.
// msOSC = weighted mean; state = msOSC > 50.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const W = Q.weights ?? [1, 3, 2], SM = Q.smooth ?? 4;
  const h = b.map(x => x[2]), l = b.map(x => x[3]), c = b.map(x => x[4]);
  const mkSw = () => ({ last: NaN, mid: NaN, prev: NaN, li: NaN, mi: NaN, pi: NaN, crossed: false });
  const upd = (s, price, idx) => { s.prev = s.mid; s.mid = s.last; s.last = price; s.pi = s.mi; s.mi = s.li; s.li = idx; };
  const pat = (s, isHigh) => isHigh ? (s.prev < s.mid && s.mid >= s.last) : (s.prev > s.mid && s.mid <= s.last);
  const mkNorm = () => ({ os: 0, pos: 0, mx: NaN, mn: NaN, buf: [] });
  const norm = (st, buy, sell) => {
    const prev = st.os;
    st.os = buy ? 1 : sell ? -1 : st.os;
    if (st.os > prev) st.mx = c[st.i];
    else if (st.os < prev) st.mx = st.mx;
    else st.mx = isNaN(st.mx) ? c[st.i] : Math.max(c[st.i], st.mx);
    if (st.os < prev) st.mn = c[st.i];
    else if (st.os > prev) st.mn = st.mn;
    else st.mn = isNaN(st.mn) ? c[st.i] : Math.min(c[st.i], st.mn);
    let v = NaN;
    if (!isNaN(st.mx) && !isNaN(st.mn) && st.mx !== st.mn) v = (c[st.i] - st.mn) / (st.mx - st.mn);
    st.buf.push(v);
    if (st.buf.length > SM) st.buf.shift();
    const good = st.buf.filter(x => !isNaN(x));
    return good.length === SM ? 100 * good.reduce((a, x) => a + x, 0) / SM : NaN;
  };
  const stH = mkSw(), stL = mkSw(), itH = mkSw(), itL = mkSw(), ltH = mkSw(), ltL = mkSw();
  const n1 = mkNorm(), n2 = mkNorm(), n3 = mkNorm();
  let prevCsH = false, prevCsL = false, prevCsH2 = false, prevCsL2 = false;
  for (let i = 0; i < n; i++) {
    n1.i = i; n2.i = i; n3.i = i;
    // short scale: swing patterns on raw highs/lows (bar i-2, i-1, i)
    let bull1 = false, bear1 = false;
    if (i >= 2) {
      if (h[i - 2] < h[i - 1] && h[i - 1] >= h[i]) { upd(stH, h[i - 1], i - 1); stH.crossed = false; }
      if (l[i - 2] > l[i - 1] && l[i - 1] <= l[i]) { stL.crossed = false; upd(stL, l[i - 1], i - 1); }
    }
    if (!isNaN(stH.last) && c[i] > stH.last && !stH.crossed) { stH.crossed = true; bull1 = true; }
    if (!isNaN(stL.last) && c[i] < stL.last && !stL.crossed) { stL.crossed = true; bear1 = true; }
    const v1 = norm(n1, bull1, bear1);
    // intermediate scale: built from the short-scale swings
    let bull2 = false, bear2 = false;
    const csH = pat(stH, true), csL = pat(stL, false);
    if (csH && !prevCsH) { upd(itH, stH.mid, stH.mi); itH.crossed = false; }
    if (csL && !prevCsL) { upd(itL, stL.mid, stL.mi); itL.crossed = false; }
    prevCsH = csH; prevCsL = csL;
    if (!isNaN(itH.last) && c[i] > itH.last && !itH.crossed) { itH.crossed = true; bull2 = true; }
    if (!isNaN(itL.last) && c[i] < itL.last && !itL.crossed) { itL.crossed = true; bear2 = true; }
    const v2 = norm(n2, bull2, bear2);
    // long scale: built from the intermediate-scale swings
    let bull3 = false, bear3 = false;
    const ciH = pat(itH, true), ciL = pat(itL, false);
    if (ciH && !prevCsH2) { upd(ltH, itH.mid, itH.mi); ltH.crossed = false; }
    if (ciL && !prevCsL2) { upd(ltL, itL.mid, itL.mi); ltL.crossed = false; }
    prevCsH2 = ciH; prevCsL2 = ciL;
    if (!isNaN(ltH.last) && c[i] > ltH.last && !ltH.crossed) { ltH.crossed = true; bull3 = true; }
    if (!isNaN(ltL.last) && c[i] < ltL.last && !ltL.crossed) { ltL.crossed = true; bear3 = true; }
    const v3 = norm(n3, bull3, bear3);
    const vals = [v1, v2, v3];
    let num = 0, den = 0;
    for (let k = 0; k < 3; k++) if (!isNaN(vals[k])) { num += W[k] * vals[k]; den += W[k]; }
    const msOSC = den > 0 ? num / den : NaN;
    o[i] = (!isNaN(msOSC) && msOSC > 50) ? 1 : 0;
  }
  return o;
}