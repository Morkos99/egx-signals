// #52 Adaptive Decycler Supertrend (SchizoQuant) - faithful port of the SQ regime.
// eff(10) -> adaptive cutoff 15..50 -> decycler alpha -> RMS(20) envelope (up*2.0, dn*2.6) -> supertrend trail.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const EL = Q.effLen ?? 10, RL = Q.rmsLen ?? 20, UP = Q.upMult ?? 2.0, DN = Q.dnMult ?? 2.6;
  const FAST = 15, SLOW = 50;
  const src = b.map(x => x[4]);
  const ema = (a, L) => { const r = new Array(a.length).fill(NaN), k = 2 / (L + 1); let e = NaN;
    for (let i = 0; i < a.length; i++) { if (isNaN(a[i])) continue; e = isNaN(e) ? a[i] : a[i] * k + e * (1 - k); r[i] = e; } return r; };
  let decycler = NaN, SQ = 0, trail = NaN;
  const res2 = [];
  for (let i = 0; i < n; i++) {
    const s = src[i];
    const sLag = i >= EL ? src[i - EL] : s;
    let noise = 0;
    for (let k = 0; k < EL; k++) { const a = i - k >= 0 ? src[i - k] : s; const bb = i - k - 1 >= 0 ? src[i - k - 1] : s; noise += Math.abs(a - bb); }
    const dirn = Math.abs(s - sLag);
    let eff = noise > 0 ? dirn / noise : 0;
    eff = Math.max(0, Math.min(1, eff));
    const cutoff = SLOW - eff * (SLOW - FAST);
    const angle = 2 * Math.PI / cutoff, cs = Math.cos(angle);
    let alpha = Math.abs(cs) > 0.000001 ? (cs + Math.sin(angle) - 1) / cs : 1;
    alpha = Math.max(0, Math.min(1, alpha));
    decycler = isNaN(decycler) ? s : alpha * 0.5 * (s + (i >= 1 ? src[i - 1] : s)) + (1 - alpha) * decycler;
    const resid = s - decycler;
    res2.push(resid * resid);
    const from = Math.max(0, res2.length - RL);
    const slice = res2.slice(from);
    const energy = slice.reduce((a, x) => a + x, 0) / slice.length;
    const rms = Math.max(Math.sqrt(Math.max(energy, 0)), 1e-9);
    const upperEnv = decycler + rms * UP, lowerEnv = decycler - rms * DN;
    if (i === 0) { SQ = s >= decycler ? 1 : -1; trail = SQ === 1 ? lowerEnv : upperEnv; o[i] = SQ === 1 ? 1 : 0; continue; }
    const prevSQ = SQ, prevTrail = trail;
    const long = prevSQ === -1 && s > prevTrail;
    const short = prevSQ === 1 && s < prevTrail;
    SQ = long ? 1 : short ? -1 : prevSQ;
    trail = SQ === 1 ? (long ? lowerEnv : Math.max(lowerEnv, prevTrail)) : (short ? upperEnv : Math.min(upperEnv, prevTrail));
    o[i] = SQ === 1 ? 1 : 0;
  }
  return o;
}
