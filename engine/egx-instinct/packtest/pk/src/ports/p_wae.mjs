// Waddah Attar Explosion V3 [NHK], defaults sensitivity 150, EMA 20/40, BB 20 x 2.0.
// t1 = (MACD(20,40) - MACD[1]) * 150; e1 = BB upper - BB lower on close (20, 2.0).
// State: long while the upward explosion t1 is above the explosion line e1 (the indicator's up-trend column beats the channel).
export function state(b, Q = {}) { const n = b.length, o = new Int8Array(n), SENS = Q.sens ?? 150, F = Q.f ?? 20, S = Q.s ?? 40, BL = Q.bl ?? 20, M = Q.mult ?? 2.0;
  const ef = new Array(n), es = new Array(n); const af = 2 / (F + 1), as = 2 / (S + 1);
  for (let i = 0; i < n; i++) { const c = b[i][4]; ef[i] = i ? ef[i - 1] + af * (c - ef[i - 1]) : c; es[i] = i ? es[i - 1] + as * (c - es[i - 1]) : c; }
  const macd = ef.map((x, i) => x - es[i]);
  for (let i = 1; i < n; i++) { const t1 = (macd[i] - macd[i - 1]) * SENS;
    let m = 0, c = 0; for (let j = Math.max(0, i - BL + 1); j <= i; j++) { m += b[j][4]; c++; } m /= c;
    let v = 0; for (let j = Math.max(0, i - BL + 1); j <= i; j++) v += (b[j][4] - m) ** 2; const sdv = Math.sqrt(v / c);
    const e1 = 2 * M * sdv; o[i] = i > S + BL && t1 > e1 && t1 > 0 ? 1 : 0; }
  return o; }
