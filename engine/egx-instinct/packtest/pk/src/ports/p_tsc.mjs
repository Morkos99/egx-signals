// #33 Trend Step Channel [BigBeluga] - faithful port of `direction`.
// atr(200); warmup (bar<300): close>=sma25+atr -> up, close<=sma25-atr -> down;
// after: low >= band+2*atr -> up, high <= band-2*atr -> down; band = step line (max/min with hl2).
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const MAL = 25, VOL = 200, W = Q.width ?? 2, WARM = Q.warmup ?? 300;
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const atr = new Array(n).fill(NaN);
  { let sum = 0, prev = NaN;
    for (let i = 1; i < n; i++) {
      const tr = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
      if (i <= VOL) { sum += tr; if (i === VOL) { prev = sum / VOL; atr[i] = prev; } }
      else { prev = (prev * (VOL - 1) + tr) / VOL; atr[i] = prev; }
    } }
  let dir = 0, band = NaN, started = false;
  for (let i = 0; i < n; i++) {
    const hl2 = (h[i] + l[i]) / 2;
    if (!isNaN(atr[i]) && i >= MAL - 1) {
      let sma = 0; for (let k = i - MAL + 1; k <= i; k++) sma += c[k]; sma /= MAL;
      if (i < WARM) {
        if (c[i] >= sma + atr[i]) dir = 1;
        if (c[i] <= sma - atr[i]) dir = 0;
      } else if (!isNaN(band)) {
        const ub = band + atr[i] * W, lb = band - atr[i] * W;
        if (l[i] >= ub) dir = 1;
        if (h[i] <= lb) dir = 0;
      }
    }
    if (!started) { band = hl2; started = true; }
    else band = dir === 1 ? Math.max(band, hl2) : Math.min(band, hl2);
    o[i] = dir;
  }
  return o;
}
