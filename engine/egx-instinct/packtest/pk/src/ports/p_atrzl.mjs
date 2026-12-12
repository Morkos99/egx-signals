// #18 ATR ZLEMA [QuantAlgo] defaults 14/14/3.5, noise filter on 0.3. State = trend (zlema vs ATR trail).
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const LL = Q.zlemaLength ?? 14, AL = 14, M = 3.5, NF = 0.3, lag = 6;
  const atr = new Float64Array(n); let a = 0;
  for (let i = 0; i < n; i++) { const tr = i ? Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])) : h[i] - l[i]; a = i ? (a * (AL - 1) + tr) / AL : tr; atr[i] = a; }
  const al = 2 / (LL + 1);
  const raw = new Float64Array(n); raw[0] = c[0];
  for (let i = 1; i < n; i++) { const s = c[i] + (c[i] - c[Math.max(0, i - lag)]); raw[i] = raw[i - 1] + al * (s - raw[i - 1]); }
  const zl = new Float64Array(n); zl[0] = raw[0];
  for (let i = 1; i < n; i++) zl[i] = Math.abs(raw[i] - zl[i - 1]) > atr[i] * NF ? raw[i] : zl[i - 1];
  let zat = zl[0] - atr[0] * M, trend = 1;
  for (let i = 0; i < n; i++) {
    const band = atr[i] * M;
    if (trend === 1) { if (zl[i] < zat) { trend = -1; zat = zl[i] + band; } else zat = Math.max(zat, zl[i] - band); }
    else { if (zl[i] > zat) { trend = 1; zat = zl[i] - band; } else zat = Math.min(zat, zl[i] + band); }
    o[i] = trend === 1 ? 1 : 0;
  }
  return o;
}
