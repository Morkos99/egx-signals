// #65 Awesome Oscillator (AO) - APPROXIMATION: the study has no trend signal (columns + colour alerts only).
// state = long while AO > 0 (sma(hl2,5) - sma(hl2,34)); flat while AO < 0.
// APPROXIMATION - CONFIRMED by the owner, decision item 65 (6 Dec 2026): the study has no signal; this rule is inferred.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), F = Q.fast ?? 5, S = Q.slow ?? 34;
  const hl2 = b.map(x => (x[2] + x[3]) / 2);
  const sma = (a, L) => { const r = new Array(a.length).fill(NaN); let s = 0;
    for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= L) s -= a[i - L]; if (i >= L - 1) r[i] = s / L; } return r; };
  const f = sma(hl2, F), sl = sma(hl2, S);
  for (let i = 0; i < n; i++) {
    if (isNaN(f[i]) || isNaN(sl[i])) { o[i] = 0; continue; }
    o[i] = (f[i] - sl[i]) > 0 ? 1 : 0;
  }
  return o;
}
