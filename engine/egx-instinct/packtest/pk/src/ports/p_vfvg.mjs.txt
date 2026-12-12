// #16 Volumatic FVG [BigBeluga] - DAILY APPROXIMATION (lower-TF volume split unavailable): plain FVG
// detection (high[2] < low with rising middle bar; mirrored bearish), mitigation on close through the gap
// edge. State follows newest active FVG direction: bullish active -> long; bearish or none -> flat.
export function state(b) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  let dir = 0, edge = NaN;
  for (let i = 2; i < n; i++) {
    const bull = h[i - 2] < l[i] && h[i - 2] < h[i - 1] && l[i - 2] < l[i];
    const bear = l[i - 2] > h[i] && l[i - 2] > l[i - 1] && h[i - 2] > h[i];
    // mitigation of active FVG first
    if (dir === 1 && c[i] < edge) dir = 0;
    else if (dir === -1 && c[i] > edge) dir = 0;
    if (bull) { dir = 1; edge = h[i - 2]; }
    else if (bear) { dir = -1; edge = l[i - 2]; }
    o[i] = dir === 1 ? 1 : 0;
  }
  return o;
}
