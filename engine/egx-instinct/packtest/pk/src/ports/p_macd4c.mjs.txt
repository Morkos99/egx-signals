// MACD 4C: MACD line (12,26,9). The four colours only shade momentum, so the state is the zero rule:
// long while the MACD line is above zero, flat while below.
export function state(b, Q = {}) { const n = b.length, o = new Int8Array(n), F = Q.f ?? 12, S = Q.s ?? 26;
  const ef = new Array(n), es = new Array(n); let af = 2 / (F + 1), as = 2 / (S + 1);
  for (let i = 0; i < n; i++) { const c = b[i][4]; ef[i] = i ? ef[i - 1] + af * (c - ef[i - 1]) : c; es[i] = i ? es[i - 1] + as * (c - es[i - 1]) : c;
    o[i] = i > S && ef[i] - es[i] > 0 ? 1 : 0; } return o; }
