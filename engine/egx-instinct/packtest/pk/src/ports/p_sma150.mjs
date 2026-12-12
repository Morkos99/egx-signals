// sma150: long when close > SMA150 (his "DESIGN A SMA150").
export function state(b, Q = {}) { const n = b.length, o = new Int8Array(n), L = Q.len ?? 150;
  let sum = 0; for (let i = 0; i < n; i++) { sum += b[i][4]; if (i >= L) sum -= b[i - L][4]; o[i] = i >= L && b[i][4] > sum / L ? 1 : 0; }
  return o; }
