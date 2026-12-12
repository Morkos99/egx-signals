// #19 MAST Trend: supertrend(3,10) dir; long when price>supertrend AND (close>sma10) (lime/blue states = close>st)
export function state(b) { const n = b.length, o = new Int8Array(n), M = 3, L = 10; const tr = b.map((x, i) => i ? Math.max(x[2] - x[3], Math.abs(x[2] - b[i - 1][4]), Math.abs(x[3] - b[i - 1][4])) : x[2] - x[3]);
  let atr = NaN, up = NaN, dn = NaN, dir = 1;
  for (let i = 0; i < n; i++) { atr = i < L ? (i ? (atr * i + tr[i]) / (i + 1) : tr[i]) : (atr * (L - 1) + tr[i]) / L; const hl = (b[i][2] + b[i][3]) / 2; let u = hl - M * atr, d = hl + M * atr;
    if (i) { if (b[i - 1][4] > up) u = Math.max(u, up); if (b[i - 1][4] < dn) d = Math.min(d, dn); if (dir === -1 && b[i][4] > dn) dir = 1; else if (dir === 1 && b[i][4] < up) dir = -1; }
    up = u; dn = d; o[i] = i > L && dir === 1 ? 1 : 0; } return o; }
