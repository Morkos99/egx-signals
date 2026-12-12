// Zero-Lag ATR Trend [BackQuant], defaults: ZLMA length 7 on HMA, ATR 14, factor 1.7.
// out = clamp(previous out, lower, upper) with upper/lower = zlma +/- 1.7 * zlmaATR; trend flips when out crosses its own previous value.
// State: long while the trend is up (last flip was up).
export function state(b, Q = {}) { const n = b.length, o = new Int8Array(n), L = Q.len ?? 7, AL = Q.atr ?? 14, FA = Q.fac ?? 1.7;
  const wma = (x, l) => { const out = new Array(x.length).fill(NaN); let s = 0, ws = 0; const den = l * (l + 1) / 2;
    for (let i = 0; i < x.length; i++) { s += x[i] * (l - 0) ; }
    // simple rolling weighted mean
    for (let i = 0; i < x.length; i++) { if (i < l - 1) continue; let acc = 0; for (let j = 0; j < l; j++) acc += x[i - j] * (l - j); out[i] = acc / den; } return out; };
  const hma = (x, l) => { const h = Math.max(1, Math.floor(l / 2)), r = Math.max(1, Math.round(Math.sqrt(l)));
    const w1 = wma(x, h), w2 = wma(x, l), d = x.map((_, i) => 2 * w1[i] - w2[i]); return wma(d, r); };
  const zl = (x, l) => { const a = hma(x, l), bb = hma(a, l); return a.map((v, i) => 2 * v - bb[i]); };
  const src = b.map(x => x[4]);
  const center = zl(src, L);
  const tr = b.map((x, i) => i ? Math.max(x[2] - x[3], Math.abs(x[2] - b[i - 1][4]), Math.abs(x[3] - b[i - 1][4])) : x[2] - x[3]);
  const atrZ = zl(tr, AL);
  let prevOut = NaN, trend = 0;
  for (let i = 0; i < n; i++) { if (!isFinite(center[i]) || !isFinite(atrZ[i])) { o[i] = 0; continue; }
    const band = atrZ[i] * FA, up = center[i] + band, lo = center[i] - band;
    let out = isFinite(prevOut) ? prevOut : center[i];
    if (lo > out) out = lo; if (up < out) out = up;
    if (isFinite(prevOut)) { if (out > prevOut) trend = 1; else if (out < prevOut) trend = 0; }
    prevOut = out; o[i] = trend; }
  return o; }
