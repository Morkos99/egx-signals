// #41 LuxAlgo Smart Money Concepts - swing structure core: pivots(50); close crossing above the unbroken
// swing-high level = bullish BOS/CHoCH (bias up), crossing below unbroken swing-low = bearish (bias down).
// State = swing trend bias: long when bullish, flat when bearish.
export function state(b, P = { len: 50 }) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const L = P.len ?? 50;
  let hiLvl = NaN, loLvl = NaN, hiX = 1, loX = 1, bias = 0;
  for (let i = L; i < n; i++) {
    const j = i - L;
    let isH = true, isL = true;
    for (let k = Math.max(0, j - L); k <= Math.min(i, j + L); k++) { if (h[k] > h[j]) isH = false; if (l[k] < l[j]) isL = false; }
    if (isH) { hiLvl = h[j]; hiX = 0; }
    if (isL) { loLvl = l[j]; loX = 0; }
    if (!hiX && !isNaN(hiLvl) && c[i] > hiLvl && c[i - 1] <= hiLvl) { bias = 1; hiX = 1; }
    if (!loX && !isNaN(loLvl) && c[i] < loLvl && c[i - 1] >= loLvl) { bias = -1; loX = 1; }
    o[i] = bias === 1 ? 1 : 0;
  }
  return o;
}
