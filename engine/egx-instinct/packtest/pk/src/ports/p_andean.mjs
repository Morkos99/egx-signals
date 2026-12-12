// #66 Andean Oscillator (alexgrover) - state = long while bull component > bear component.
// up1/up2/dn1/dn2 exponential envelopes, alpha = 2/(len+1), len=50; bull = sqrt(dn2-dn1^2), bear = sqrt(up2-up1^2).
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), L = Q.len ?? 50, a = 2 / (L + 1);
  let up1 = 0, up2 = 0, dn1 = 0, dn2 = 0, started = false;
  for (let i = 0; i < n; i++) {
    const C = b[i][4], O = b[i][1];
    if (!started) { up1 = C; up2 = C * C; dn1 = C; dn2 = C * C; started = true; }
    up1 = Math.max(C, O, up1 - (up1 - C) * a);
    up2 = Math.max(C * C, O * O, up2 - (up2 - C * C) * a);
    dn1 = Math.min(C, O, dn1 + (C - dn1) * a);
    dn2 = Math.min(C * C, O * O, dn2 + (C * C - dn2) * a);
    const bull = Math.sqrt(Math.max(0, dn2 - dn1 * dn1));
    const bear = Math.sqrt(Math.max(0, up2 - up1 * up1));
    o[i] = bull > bear ? 1 : 0;
  }
  return o;
}
