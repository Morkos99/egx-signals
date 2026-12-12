// sigch: "Signal Channel" — his saved copy (pine_saved, 287 lines), ported 6 Dec 2026 (item 81, the 20).
// The signal is the script's own supertrend: Keltner-based bands (SMA10 +/- 2*(high-low), factor 2.8) with the
// standard ratchet; BUY when close crosses above it, SELL when close crosses below. The three hilo channels
// (g1/g2/g3), the regression channel and the bar colouring carry no BUY/SELL, so they are not state.
// State: 1 after a BUY until a SELL, else 0.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const factor = Q.factor ?? 2.8, kel = Q.kel ?? 10;
  const ub = new Float64Array(n), lb = new Float64Array(n), sup = new Float64Array(n);
  let pos = 0;
  for (let i = 0; i < n; i++) {
    const c = b[i][4], c1 = i ? b[i - 1][4] : c;
    let ma = 0; const k0 = Math.max(0, i - kel + 1);
    for (let k = k0; k <= i; k++) ma += b[k][4];
    ma /= (i - k0 + 1);
    const rangec = 2 * (b[i][2] - b[i][3]);
    let U = c + factor * rangec, L = c - factor * rangec;
    const pU = i ? ub[i - 1] : 0, pL = i ? lb[i - 1] : 0;
    L = (L > pL || c1 < pL) ? L : pL;
    U = (U < pU || c1 > pU) ? U : pU;
    ub[i] = U; lb[i] = L;
    let dir;
    if (i === 0) dir = 1;
    else if (sup[i - 1] === pU) dir = c > U ? -1 : 1;
    else dir = c < L ? 1 : -1;
    sup[i] = dir === -1 ? L : U;
    if (i) {
      if (c > sup[i] && c1 <= sup[i - 1]) pos = 1;
      else if (c < sup[i] && c1 >= sup[i - 1]) pos = 0;
    }
    o[i] = pos;
  }
  return o;
}
