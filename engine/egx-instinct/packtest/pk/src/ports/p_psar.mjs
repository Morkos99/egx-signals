// psar: standard Parabolic SAR (AF 0.02, max 0.2). Long when close > SAR.
export function state(b, Q = {}) { const n = b.length, o = new Int8Array(n), AF = Q.af ?? 0.02, MX = Q.mx ?? 0.2;
  if (!n) return o; let up = b[0][4] >= b[0][1], sar = up ? b[0][3] : b[0][2], ep = up ? b[0][2] : b[0][3], af = AF;
  for (let i = 1; i < n; i++) { const h = b[i][2], l = b[i][3], c = b[i][4];
    sar = sar + af * (ep - sar);
    if (up) { if (l < sar) { up = false; sar = ep; ep = l; af = AF; } else if (h > ep) { ep = h; af = Math.min(af + AF, MX); } }
    else { if (h > sar) { up = true; sar = ep; ep = h; af = AF; } else if (l < ep) { ep = l; af = Math.min(af + AF, MX); } }
    o[i] = up && c > sar ? 1 : 0; }
  return o; }
