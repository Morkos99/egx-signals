// #23 Concept Dual SuperTrend (fast 2/10, slow 3/10, hl2, Wilder ATR) - APPROXIMATION:
// state = long when both trends up, flat when both down (hold otherwise).
export function state(b) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]);
  const hl2 = c.map((x, i) => (h[i] + l[i]) / 2);
  const atr = new Float64Array(n); let a = 0;
  for (let i = 0; i < n; i++) { const tr = i ? Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])) : h[i] - l[i]; a = i ? (a * 9 + tr) / 10 : tr; atr[i] = a; }
  const st = (mult) => {
    const tr = new Int8Array(n).fill(1);
    let pU = NaN, pD = NaN;
    for (let i = 0; i < n; i++) {
      let up = hl2[i] - mult * atr[i], dn = hl2[i] + mult * atr[i];
      if (i) { up = c[i - 1] > pU ? Math.max(up, pU) : up; dn = c[i - 1] < pD ? Math.min(dn, pD) : dn; }
      if (i) { if (tr[i - 1] === -1 && c[i] > pD) tr[i] = 1; else if (tr[i - 1] === 1 && c[i] < pU) tr[i] = -1; else tr[i] = tr[i - 1]; }
      pU = up; pD = dn;
    }
    return tr;
  };
  const f = st(2), s = st(3);
  let cur = 0;
  for (let i = 1; i < n; i++) {
    if (f[i] === 1 && s[i] === 1) cur = 1;
    else if (f[i] === -1 && s[i] === -1) cur = 0;
    o[i] = cur;
  }
  return o;
}
