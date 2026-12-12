// #61 Rainbow Adaptive RSI (RAR, LuxAlgo) - state = long when rsi(ama,15) > trigger EMA (the "crossing points").
// ama = adaptive MA driven by |rsi(src-ama[1],15)/100 - 0.5|^power; trigger = ema(rsi(ema(src,7.5),15),7.5). power=1.
// FAST: identical arithmetic; the per-bar rsi(dif.slice(0,i+1),15)[i] prefix recompute is replaced by the
// equivalent incremental RMA recursion (rsi is causal, so the value at i is the same). O(n^2) -> O(n).
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), L = Q.len ?? 15, P = Q.power ?? 1, H = L / 2;
  const rma = (a, L) => { const r = new Array(a.length).fill(NaN); let prev = NaN;
    for (let i = 0; i < a.length; i++) { if (isNaN(a[i])) continue; prev = isNaN(prev) ? a[i] : (prev * (L - 1) + a[i]) / L; r[i] = prev; } return r; };
  const ema = (a, L) => { const r = new Array(a.length).fill(NaN), k = 2 / (L + 1); let e = NaN;
    for (let i = 0; i < a.length; i++) { if (isNaN(a[i])) continue; e = isNaN(e) ? a[i] : a[i] * k + e * (1 - k); r[i] = e; } return r; };
  const rsi = (a, L) => { const n2 = a.length, g = new Array(n2).fill(NaN), l = new Array(n2).fill(NaN);
    for (let i = 1; i < n2; i++) { const d = a[i] - a[i - 1]; g[i] = d > 0 ? d : 0; l[i] = d < 0 ? -d : 0; }
    const ag = rma(g, L), al = rma(l, L), out = new Array(n2).fill(NaN);
    for (let i = 0; i < n2; i++) if (!isNaN(ag[i]) && !isNaN(al[i])) out[i] = al[i] === 0 ? 100 : 100 - 100 / (1 + ag[i] / al[i]);
    return out; };
  const close = b.map(x => x[4]);
  const ama = new Array(n).fill(NaN);
  let prev = NaN, ag = NaN, al = NaN, first = true, difPrev = 0;
  for (let i = 0; i < n; i++) {
    if (i === 0) { prev = close[0]; ama[0] = prev; difPrev = 0; continue; }
    const dif = close[i] - prev;          // dif[i]
    const dd = dif - difPrev;             // rsi(dif) takes the first difference of dif
    difPrev = dif;
    const g = dd > 0 ? dd : 0, l = dd < 0 ? -dd : 0;
    if (first) { ag = g; al = l; first = false; }
    else { ag = (ag * (L - 1) + g) / L; al = (al * (L - 1) + l) / L; }
    const rd = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
    const alpha = isNaN(rd) ? 0.5 : Math.abs(rd / 100 - 0.5);
    prev = prev + Math.pow(alpha, P) * (close[i] - prev);
    ama[i] = prev;
  }
  const main = rsi(ama, L);
  const inner = ema(close, H), trig = ema(rsi(inner, L), H);
  for (let i = 0; i < n; i++) o[i] = (!isNaN(main[i]) && !isNaN(trig[i]) && main[i] > trig[i]) ? 1 : 0;
  return o;
}
