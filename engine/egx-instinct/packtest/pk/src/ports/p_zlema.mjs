// #40 ZLEMA(14): long when zlema rising
export function state(b) { const n = b.length, o = new Int8Array(n), L = 14, lag = Math.floor((L - 1) / 2), a = 2 / (L + 1); let e = NaN, p = NaN;
  for (let i = 0; i < n; i++) { if (i < lag) continue; const v = b[i][4] + (b[i][4] - b[i - lag][4]); e = isNaN(e) ? v : a * v + (1 - a) * e; if (i > L * 3) o[i] = e > p ? 1 : 0; p = e; } return o; }
