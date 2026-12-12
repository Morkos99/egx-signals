// #46 Trend Magic: long when CCI>=0 side line rising (swap==1), flat when swap==-1
export function state(b) { const n = b.length, o = new Int8Array(n); const tr = b.map((x, i) => i ? Math.max(x[2] - x[3], Math.abs(x[2] - b[i - 1][4]), Math.abs(x[3] - b[i - 1][4])) : x[2] - x[3]);
  const cci = new Array(n).fill(0); const tp = b.map(x => (x[2] + x[3] + x[4]) / 3);
  for (let i = 19; i < n; i++) { let m = 0; for (let j = i - 19; j <= i; j++) m += tp[j]; m /= 20; let d = 0; for (let j = i - 19; j <= i; j++) d += Math.abs(tp[j] - m); d /= 20; cci[i] = d ? (tp[i] - m) / (0.015 * d) : 0; }
  let bu = NaN, bd = NaN, x0 = NaN, swap = 0;
  for (let i = 0; i < n; i++) { if (i < 20) { o[i] = 0; continue; }
    let s = 0; for (let j = i - 4; j <= i; j++) s += tr[j]; s /= 5; let nbd = b[i][2] + s, nbu = b[i][3] - s; const lc = cci[i - 1];
    if (cci[i] >= 0 && lc < 0) nbu = bd; if (cci[i] <= 0 && lc > 0) nbd = bu;
    if (cci[i] >= 0) { if (nbu < bu) nbu = bu; } else if (cci[i] <= 0) { if (nbd > bd) nbd = bd; }
    bu = nbu; bd = nbd; const x = cci[i] >= 0 ? bu : cci[i] <= 0 ? bd : x0;
    if (x > x0) swap = 1; else if (x < x0) swap = -1; x0 = x; o[i] = swap === 1 ? 1 : 0; } return o; }
