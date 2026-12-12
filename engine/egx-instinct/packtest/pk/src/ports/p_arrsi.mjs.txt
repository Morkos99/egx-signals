// #57 Advanced RSI Strategy - Combined mode core (no half-exit, score filter off by default):
// RSI(9) x RSI(34); buy when fast crosses above slow AND both > 50 (or pending cross then both > 50 with
// fast > slow); exit when fast crosses below slow AND both < 50.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]);
  const rsi = (L) => { const r = new Float64Array(n); let au = 0, ad = 0;
    for (let i = 1; i < n; i++) { const ch = c[i] - c[i - 1]; const u = Math.max(ch, 0), d = Math.max(-ch, 0);
      if (i <= L) { au = (au * (i - 1) + u) / i; ad = (ad * (i - 1) + d) / i; }
      else { au = (au * (L - 1) + u) / L; ad = (ad * (L - 1) + d) / L; }
      r[i] = ad === 0 ? 100 : au === 0 ? 0 : 100 - 100 / (1 + au / ad); } return r; };
  const r1 = rsi(9), r2 = rsi(Q.len2 ?? 34);
  let pos = 0, pending = false;
  for (let i = 1; i < n; i++) {
    const crossUp = r1[i] > r2[i] && r1[i - 1] <= r2[i - 1];
    const crossDn = r1[i] < r2[i] && r1[i - 1] >= r2[i - 1];
    const both50 = r1[i] > 50 && r2[i] > 50, bothB50 = r1[i] < 50 && r2[i] < 50;
    if (!pos) {
      if (crossUp) pending = true;
      if (crossDn) pending = false;
      if ((crossUp && both50) || (pending && both50 && r1[i] > r2[i])) { pos = 1; pending = false; }
    } else {
      if (crossDn && bothB50) pos = 0;
      else if (bothB50) pos = 0; // 50-level fallback keeps state honest
    }
    o[i] = pos;
  }
  return o;
}
