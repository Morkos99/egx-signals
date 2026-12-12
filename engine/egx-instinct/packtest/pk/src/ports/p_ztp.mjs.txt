// #56 Zeiierman Trend Pressure - port of the Pressure Core regime (bull / bear / neutral colour logic).
// Z-Pulse = smoothed weighted %R blend; Z-Trend = adaptive-persistence EMA of the weighted %R confluence;
// Pressure Core c0 = 0.65*ema(prs(112),3) + 0.35*ema(prs(21),16) on a 0-100 range.
// state = 1 when c0 > 50 and cg > 50 (bull), 0 when both < 50 (bear), holds while neutral.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const fl = Q.fl ?? 21, pl = Q.pl ?? 9, ps = Q.ps ?? 7, sl = Q.sl ?? 55, ml = Q.ml ?? 120;
  const ts = Q.ts ?? 5, db = Q.db ?? 9.0, rm = Q.rm ?? 16, gw = Q.gw ?? 0.65;
  const RL = 21, GL = 112, GM = 3, SW = 0.18, MW = 0.72;
  const h = b.map(x => x[2]), l = b.map(x => x[3]), c = b.map(x => x[4]), op = b.map(x => x[1]);
  const hlc3 = b.map(x => (x[2] + x[3] + x[4]) / 3);
  const hi = (arr, i, k) => { let m = -Infinity; for (let j = Math.max(0, i - k + 1); j <= i; j++) m = Math.max(m, arr[j]); return m; };
  const lo = (arr, i, k) => { let m = Infinity; for (let j = Math.max(0, i - k + 1); j <= i; j++) m = Math.min(m, arr[j]); return m; };
  const emaArr = (a, L) => { const r = new Array(a.length).fill(NaN), k = 2 / (L + 1); let e = NaN;
    for (let i = 0; i < a.length; i++) { if (isNaN(a[i])) continue; e = isNaN(e) ? a[i] : a[i] * k + e * (1 - k); r[i] = e; } return r; };
  const clp = (v, a, z) => Math.max(a, Math.min(z, v));
  const wr = (k) => { const r = new Array(n).fill(NaN);
    for (let i = 0; i < n; i++) { const hh = hi(h, i, k), ll = lo(l, i, k); r[i] = 100 * (c[i] - hh) / Math.max(hh - ll, 1e-9); } return r; };
  const prs = (k) => { const r = new Array(n).fill(NaN);
    for (let i = 0; i < n; i++) {
      const hh = hi(h, i, k), ll = lo(l, i, k), rg = Math.max(hh - ll, 1e-9), cr = Math.max(h[i] - l[i], 1e-9);
      const bh0 = Math.max(op[i], c[i]), bl0 = Math.min(op[i], c[i]);
      const uw = h[i] - bh0, lw = bl0 - l[i];
      const cl = (c[i] - ll) / rg, mn = (hlc3[i] - ll) / rg;
      const bd = ((c[i] - op[i]) / cr + 1) * 0.5, wk = ((lw - uw) / cr + 1) * 0.5;
      const p5 = i >= 5 ? c[i - 5] : c[i];
      const im = ((c[i] - p5) / rg + 1) * 0.5;
      r[i] = clp((cl * 0.42 + mn * 0.23 + bd * 0.13 + wk * 0.12 + im * 0.10) * 100, 0, 100);
    } return r; };
  const rz0 = wr(fl), rz1 = wr(sl), rz2 = wr(ml);
  const stk = (src, k) => { const r = new Array(n).fill(NaN);
    for (let i = 0; i < n; i++) { const hh = hi(src, i, k), ll = lo(src, i, k); r[i] = -100 + 100 * (src[i] - ll) / Math.max(hh - ll, 1e-10); } return r; };
  const rp = stk(rz0, pl);
  const pr = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) if (!isNaN(rz0[i]) && !isNaN(rp[i])) pr[i] = clp(rz0[i] * 0.72 + rp[i] * 0.28, -100, 0);
  const pzArr = emaArr(pr, ps);
  const cpArr = emaArr(prs(RL), rm), cgArr = emaArr(prs(GL), GM);
  const dabs = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) if (!isNaN(rz0[i]) && !isNaN(rz1[i]) && !isNaN(rz2[i])) dabs[i] = Math.abs(rz0[i] - rz1[i]) + Math.abs(rz1[i] - rz2[i]) + Math.abs(rz0[i] - rz2[i]);
  const absd = new Array(n).fill(NaN);
  for (let i = 1; i < n; i++) absd[i] = Math.abs(c[i] - c[i - 1]);
  const effArr = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    if (i < sl) continue;
    let s = 0, cnt = 0;
    for (let j = Math.max(1, i - sl + 1); j <= i; j++) { if (!isNaN(absd[j])) { s += absd[j]; cnt++; } }
    const p = cnt ? (s / cnt) * sl : NaN;
    const num = Math.abs(c[i] - c[i - sl]);
    effArr[i] = (isNaN(p) || p === 0) ? NaN : clp(num / Math.max(p, 1e-9), 0, 1);
  }
  let ud = 0, dd = 0, tz = NaN, tgPrev = NaN, est = 0, ucn = 0, lcn = 0;
  const fw = Math.max(0, 1 - SW - MW);
  const base = 2 / (ts + 1);
  const d0 = Q.sn !== undefined ? Q.sn - 5 : 2, ez = clp((Q.zn ?? 20) - d0 * 4, 8, 42), rb = clp(8 + d0 * 1.75, 1, 18);
  const cf = (Q.sn ?? 7) <= 5 ? 1 : (Q.sn ?? 7) <= 7 ? 2 : (Q.sn ?? 7) <= 9 ? 3 : 4;
  let trend = 0;
  for (let i = 0; i < n; i++) {
    if (isNaN(pzArr[i]) || isNaN(cgArr[i]) || isNaN(cpArr[i]) || isNaN(dabs[i])) { o[i] = 0; continue; }
    const cn = clp((rz0[i] * fw + rz1[i] * SW + rz2[i] * MW) / (fw + SW + MW), -100, 0);
    const ag = 1 - clp(dabs[i] / 300, 0, 1);
    const ef = isNaN(effArr[i]) ? 0 : effArr[i];
    ud = cn > -30 ? Math.min(1, ud * 0.93 + 0.07) : ud * 0.94;
    dd = cn < -70 ? Math.min(1, dd * 0.93 + 0.07) : dd * 0.94;
    const tg0 = clp(cn + db * (ud - dd), -100, 0);
    const ka = 2 / (2 + 1);
    const tg = isNaN(tgPrev) ? tg0 : tg0 * ka + tgPrev * (1 - ka);
    tgPrev = tg;
    if (isNaN(tz)) tz = tg;
    else {
      const side = rz2[i] > -50 ? 1 : rz2[i] < -50 ? -1 : 0;
      const pull = (side === 1 && tg < tz) || (side === -1 && tg > tz);
      const lk = clp(0.15 + ag * ef * 0.92, 0, 0.97);
      const pa = pull ? Math.max(0.015, base * (1 - lk)) : Math.max(base * 0.75, 0.03);
      tz = clp(tz + pa * (tg - tz), -100, 0);
    }
    const c0 = cgArr[i] * gw + cpArr[i] * (1 - gw);
    const up = -ez, dn = -100 + ez, ur = up - rb, lr = dn + rb;
    const uc = pzArr[i] >= up && tz >= up, lc = pzArr[i] <= dn && tz <= dn;
    ucn = uc ? ucn + 1 : 0; lcn = lc ? lcn + 1 : 0;
    const fastExit = (Q.sn ?? 7) <= 2;
    const ux = fastExit ? (pzArr[i] < ur || tz < ur) : (pzArr[i] < ur && tz < ur);
    const lx = fastExit ? (pzArr[i] > lr || tz > lr) : (pzArr[i] > lr && tz > lr);
    if (est === 0) { if (ucn >= cf) est = 1; else if (lcn >= cf) est = -1; }
    else if (est === 1 && ux) est = 0;
    else if (est === -1 && lx) est = 0;
    if (c0 > 50 && cgArr[i] > 50) trend = 1;
    else if (c0 < 50 && cgArr[i] < 50) trend = 0;
    o[i] = trend;
  }
  return o;
}
