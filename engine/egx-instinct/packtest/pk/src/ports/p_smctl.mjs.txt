// #20 SMC AND TRENDLINE - market-structure core (trendline drawing skipped): swing pivots; when close
// breaks above the active swing high prevBreakoutDir=1 (long), below active swing low = -1 (flat).
// Pivot levels stay active until broken; a new pivot replaces the level.
export function state(b, P = { len: 30 }) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const L = P.len ?? 30;
  let prevHigh = NaN, prevLow = NaN, highActive = false, lowActive = false, dir = 0;
  for (let i = L; i < n; i++) {
    const j = i - L;
    let isH = true, isL = true;
    for (let k = Math.max(0, j - L); k <= Math.min(i, j + L); k++) { if (h[k] > h[j]) isH = false; if (l[k] < l[j]) isL = false; }
    if (isH) { prevHigh = h[j]; highActive = true; }
    if (isL) { prevLow = l[j]; lowActive = true; }
    if (highActive && c[i] > prevHigh) { dir = 1; highActive = false; }
    if (lowActive && c[i] < prevLow) { dir = -1; lowActive = false; }
    o[i] = dir === 1 ? 1 : 0;
  }
  return o;
}
