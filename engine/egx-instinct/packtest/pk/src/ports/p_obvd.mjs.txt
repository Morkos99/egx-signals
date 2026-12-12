// #24 Order Blocks Volume Delta 3D | Flux Charts - structure core approximation (skips LTF volume POC):
// pivots(swingLen) on high/low; bullish BOS = close crosses above swing high -> long; bearish BOS = close
// crosses below swing low -> flat.
export function state(b, P = { swingLen: 5 }) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const S = P.swingLen ?? 5;
  let sh = NaN, sl = NaN, st = 0;
  for (let i = S; i < n; i++) {
    const j = i - S;
    let isH = true, isL = true;
    for (let k = Math.max(0, j - S); k <= Math.min(i, j + S); k++) { if (h[k] > h[j]) isH = false; if (l[k] < l[j]) isL = false; }
    if (isH) sh = h[j];
    if (isL) sl = l[j];
    if (!isNaN(sh) && c[i] > sh && c[i - 1] <= sh) st = 1;
    else if (!isNaN(sl) && c[i] < sl && c[i - 1] >= sl) st = 0;
    o[i] = st;
  }
  return o;
}
