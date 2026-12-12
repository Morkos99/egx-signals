// #69 ADX and DI: long when DI+>DI- and ADX>=20 (sma-smoothed DX)
export function state(b) { const n = b.length, o = new Int8Array(n), len = 14; let st = 0, sp = 0, sm = 0; const dx = new Array(n).fill(0);
  for (let i = 0; i < n; i++) { const pc = i ? b[i - 1][4] : 0, ph = i ? b[i - 1][2] : 0, pl = i ? b[i - 1][3] : 0; const tr = Math.max(b[i][2] - b[i][3], Math.abs(b[i][2] - pc), Math.abs(b[i][3] - pc));
    const dp = b[i][2] - ph > pl - b[i][3] ? Math.max(b[i][2] - ph, 0) : 0, dm = pl - b[i][3] > b[i][2] - ph ? Math.max(pl - b[i][3], 0) : 0;
    st = st - st / len + tr; sp = sp - sp / len + dp; sm = sm - sm / len + dm; const P = sp / st * 100, M = sm / st * 100; dx[i] = Math.abs(P - M) / ((P + M) || 1) * 100;
    let a = 0; if (i >= len) { for (let j = i - len + 1; j <= i; j++) a += dx[j]; a /= len; } o[i] = i > 2 * len && P > M && a >= 20 ? 1 : 0; } return o; }
