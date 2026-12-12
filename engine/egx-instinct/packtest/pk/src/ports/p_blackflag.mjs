// #51 Blackflag FTS (Duyck / Jose Azcarate) - faithful port of `Trend`.
// modified true range (HiLo capped by 1.5*sma(range,28), HRef/LRef gaps), loss = 5*Wilder(TR,28),
// TrendUp/Dn trails, Trend := close > TrendDown[1] ? 1 : close < TrendUp[1] ? -1 : hold. state = Trend==1.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), P = Q.atrPeriod ?? 28, F = Q.atrFactor ?? 5;
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const rngSma = new Array(n).fill(NaN);
  { let s = 0; for (let i = 0; i < n; i++) { s += h[i] - l[i]; if (i >= P) s -= h[i - P] - l[i - P]; if (i >= P - 1) rngSma[i] = s / P; } }
  const tr = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    if (i === 0) { tr[i] = h[0] - l[0]; continue; }
    const hiLo = isNaN(rngSma[i]) ? h[i] - l[i] : Math.min(h[i] - l[i], 1.5 * rngSma[i]);
    const hRef = l[i] <= h[i - 1] ? h[i] - c[i - 1] : (h[i] - c[i - 1]) - 0.5 * (l[i] - h[i - 1]);
    const lRef = h[i] >= l[i - 1] ? c[i - 1] - l[i] : (c[i - 1] - l[i]) - 0.5 * (l[i - 1] - h[i]);
    tr[i] = Math.max(hiLo, hRef, lRef);
  }
  const wild = new Array(n).fill(NaN);
  { let w = NaN; for (let i = 0; i < n; i++) { if (isNaN(w)) w = tr[i]; else w = w + (tr[i] - w) / P; wild[i] = w; } }
  let tu = NaN, td = NaN, trend = 1;
  for (let i = 0; i < n; i++) {
    const loss = F * wild[i], up = c[i] - loss, dn = c[i] + loss;
    const tuP = tu, tdP = td;
    tu = (!isNaN(tuP) && c[i - 1] > tuP) ? Math.max(up, tuP) : up;
    td = (!isNaN(tdP) && c[i - 1] < tdP) ? Math.min(dn, tdP) : dn;
    trend = (!isNaN(tdP) && c[i] > tdP) ? 1 : ((!isNaN(tuP) && c[i] < tuP) ? -1 : trend);
    o[i] = trend === 1 ? 1 : 0;
  }
  return o;
}
