// #6 Comprehensive Trading Indicator V3 - the file is a bundle of 5 independent indicators with separate
// alerts and NO combined signal, so the key is its first/primary component: the Range Filter (per 100, mult 4).
// smoothrng = ema(ema(|close-close[1]|,100), 199)*4; rngfilt trails; upward/downward run counters;
// rf_CondIni = +1 while longCond, -1 while shortCond, holds otherwise. state = rf_CondIni == 1.
// SELECTION NOTE: which component defines this key is a choice; logged in APPROX_KEYS.md.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const PER = Q.per ?? 100, M = Q.mult ?? 4;
  const src = b.map(x => x[4]);
  const wper = PER * 2 - 1;
  const ema = (a, L) => { const r = new Array(a.length).fill(NaN), k = 2 / (L + 1); let e = NaN;
    for (let i = 0; i < a.length; i++) { if (isNaN(a[i])) continue; e = isNaN(e) ? a[i] : a[i] * k + e * (1 - k); r[i] = e; } return r; };
  const absd = new Array(n).fill(NaN);
  for (let i = 1; i < n; i++) absd[i] = Math.abs(src[i] - src[i - 1]);
  const avrng = ema(absd, PER);
  const smrng = ema(avrng, wper).map(v => v * M);
  let filt = NaN, prevFilt = NaN, up = 0, dn = 0, cond = 0;
  for (let i = 0; i < n; i++) {
    if (isNaN(smrng[i])) { o[i] = 0; continue; }
    filt = isNaN(filt) ? src[i] : (src[i] > filt ? (src[i] - smrng[i] < filt ? filt : src[i] - smrng[i]) : (src[i] + smrng[i] > filt ? filt : src[i] + smrng[i]));
    const pf = i >= 1 ? prevFilt : filt;
    up = filt > pf ? up + 1 : filt < pf ? 0 : up;
    dn = filt < pf ? dn + 1 : filt > pf ? 0 : dn;
    prevFilt = filt;
    const s = src[i], s1 = i >= 1 ? src[i - 1] : src[i];
    const longCond = (s > filt && s > s1 && up > 0) || (s > filt && s < s1 && up > 0);
    const shortCond = (s < filt && s < s1 && dn > 0) || (s < filt && s > s1 && dn > 0);
    cond = longCond ? 1 : shortCond ? -1 : cond;
    o[i] = cond === 1 ? 1 : 0;
  }
  return o;
}