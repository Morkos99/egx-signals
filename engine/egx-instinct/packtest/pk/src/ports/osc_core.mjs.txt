// osc_core.mjs — the indicator math for the internal keys, transcribed from the owner's own Pine files.
// Bar layout: b[i] = [date, open, high, low, close, volume].
const C = b => b.map(x => x[4]), H = b => b.map(x => x[2]), L = b => b.map(x => x[3]), V = b => b.map(x => x[5]);
export function sma(a, n) { // NaN-aware: the window starts at the first finite value, so a warm-up
  // NaN in the source series cannot poison the running sum for the rest of the history.
  const o = new Float64Array(a.length).fill(NaN);
  let start = 0; while (start < a.length && !Number.isFinite(a[start])) start++;
  let s = 0, cnt = 0;
  for (let i = start; i < a.length; i++) { s += a[i]; cnt++; if (cnt > n) { s -= a[i - n]; cnt = n; } if (cnt === n) o[i] = s / n; }
  return o; }
export function wma(a, n) { const o = new Float64Array(a.length).fill(NaN), d = n * (n + 1) / 2; for (let i = n - 1; i < a.length; i++) { let s = 0; for (let k = 0; k < n; k++) s += a[i - k] * (n - k); o[i] = s / d; } return o; }
export function ema(a, n) { const o = new Float64Array(a.length).fill(NaN), k = 2 / (n + 1); let p = NaN; for (let i = 0; i < a.length; i++) { p = Number.isFinite(p) ? a[i] * k + p * (1 - k) : a[i]; if (i >= n - 1) o[i] = p; } return o; }
export function rma(a, n) { // Pine ta.rma: seeds with the SMA of the first n values, then Wilder smoothing.
  const o = new Float64Array(a.length).fill(NaN);
  let start = 0; while (start < a.length && !Number.isFinite(a[start])) start++;
  if (start + n > a.length) return o;
  let s = 0; for (let i = start; i < start + n; i++) s += a[i];
  let p = s / n; o[start + n - 1] = p;
  for (let i = start + n; i < a.length; i++) { p = (p * (n - 1) + a[i]) / n; o[i] = p; }
  return o; }
export function rsi(b, n = 14) { const c = C(b), up = new Float64Array(c.length).fill(NaN), dn = new Float64Array(c.length).fill(NaN); up[0] = NaN; dn[0] = NaN;
  for (let i = 1; i < c.length; i++) { const d = c[i] - c[i - 1]; up[i] = d > 0 ? d : 0; dn[i] = d < 0 ? -d : 0; }
  const u = rma(up, n), d = rma(dn, n), o = new Float64Array(c.length).fill(NaN);
  for (let i = 0; i < c.length; i++) if (Number.isFinite(u[i]) && Number.isFinite(d[i])) o[i] = d[i] === 0 ? 100 : 100 - 100 / (1 + u[i] / d[i]);
  return o; }
export function macd(b, f = 12, s = 26, sig = 9) { const c = C(b), ef = ema(c, f), es = ema(c, s);
  const line = new Float64Array(c.length).fill(NaN); for (let i = 0; i < c.length; i++) if (Number.isFinite(ef[i]) && Number.isFinite(es[i])) line[i] = ef[i] - es[i];
  const first = line.findIndex(Number.isFinite); const sub = Array.from(line).slice(first).map(x => Number.isFinite(x) ? x : 0);
  const sg = ema(sub, sig), signal = new Float64Array(c.length).fill(NaN);
  for (let i = 0; i < sub.length; i++) if (Number.isFinite(sg[i])) signal[first + i] = sg[i];
  const hist = new Float64Array(c.length).fill(NaN); for (let i = 0; i < c.length; i++) if (Number.isFinite(line[i]) && Number.isFinite(signal[i])) hist[i] = line[i] - signal[i];
  return { line, signal, hist }; }
export function stoch(b, n = 14) { const c = C(b), h = H(b), l = L(b), o = new Float64Array(c.length).fill(NaN);
  for (let i = n - 1; i < c.length; i++) { let hh = -Infinity, ll = Infinity; for (let k = 0; k < n; k++) { if (h[i - k] > hh) hh = h[i - k]; if (l[i - k] < ll) ll = l[i - k]; } o[i] = hh === ll ? 50 : 100 * (c[i] - ll) / (hh - ll); }
  return o; }
export function mfi(b, n = 14) { const h = H(b), l = L(b), c = C(b), v = V(b), pos = new Float64Array(c.length).fill(0), neg = new Float64Array(c.length).fill(0);
  for (let i = 1; i < c.length; i++) { const tp = (h[i] + l[i] + c[i]) / 3, pt = (h[i - 1] + l[i - 1] + c[i - 1]) / 3, mf = tp * v[i];
    if (tp > pt) pos[i] = mf; else if (tp < pt) neg[i] = mf; }
  const o = new Float64Array(c.length).fill(NaN);
  for (let i = n; i < c.length; i++) { let p = 0, q = 0; for (let k = 0; k < n; k++) { p += pos[i - k]; q += neg[i - k]; }
    o[i] = q === 0 ? 100 : 100 - 100 / (1 + p / q); }
  return o; }
export function williams(b, n = 14) { const c = C(b), h = H(b), l = L(b), o = new Float64Array(c.length).fill(NaN);
  for (let i = n - 1; i < c.length; i++) { let hh = -Infinity, ll = Infinity; for (let k = 0; k < n; k++) { if (h[i - k] > hh) hh = h[i - k]; if (l[i - k] < ll) ll = l[i - k]; }
    o[i] = hh === ll ? -50 : -100 * (hh - c[i]) / (hh - ll); }
  return o; }
export function hma(b, n = 21) { const c = C(b), half = Math.floor(n / 2), w1 = wma(c, half), w2 = wma(c, n);
  const raw = new Float64Array(c.length).fill(NaN); for (let i = 0; i < c.length; i++) if (Number.isFinite(w1[i]) && Number.isFinite(w2[i])) raw[i] = 2 * w1[i] - w2[i];
  const first = raw.findIndex(Number.isFinite), sub = Array.from(raw).slice(first).map(x => Number.isFinite(x) ? x : 0);
  const out = wma(sub, Math.round(Math.sqrt(n))), o = new Float64Array(c.length).fill(NaN);
  for (let i = 0; i < sub.length; i++) if (Number.isFinite(out[i])) o[first + i] = out[i];
  return o; }
export function roc(b, n = 12) { const c = C(b), o = new Float64Array(c.length).fill(NaN);
  for (let i = n; i < c.length; i++) o[i] = 100 * (c[i] / c[i - n] - 1); return o; }
export function cmo(b, n = 14) { const c = C(b), o = new Float64Array(c.length).fill(NaN);
  for (let i = n; i < c.length; i++) { let up = 0, dn = 0; for (let k = 1; k <= n; k++) { const d = c[i - k + 1] - c[i - k]; if (d > 0) up += d; else dn += -d; }
    o[i] = (up + dn) === 0 ? 0 : 100 * (up - dn) / (up + dn); }
  return o; }
export function aroon(b, n = 14) { const h = H(b), l = L(b), up = new Float64Array(h.length).fill(NaN), dn = new Float64Array(l.length).fill(NaN);
  for (let i = n; i < h.length; i++) { let hb = 0, lb = 0, hh = -Infinity, ll = Infinity;
    for (let k = 0; k <= n; k++) { if (h[i - k] > hh) { hh = h[i - k]; hb = k; } if (l[i - k] < ll) { ll = l[i - k]; lb = k; } }
    up[i] = 100 * (n - hb) / n; dn[i] = 100 * (n - lb) / n; }
  return { up, dn }; }
export function bool(arr, test) { const o = new Int8Array(arr.length); for (let i = 0; i < arr.length; i++) o[i] = test(arr, i) ? 1 : 0; return o; }
export function dmi(b, n = 14, nsig = 14) { const h = H(b), l = L(b), c = C(b), N = b.length;
  const plus = new Float64Array(N).fill(NaN), minus = new Float64Array(N).fill(NaN), tr = new Float64Array(N).fill(NaN);
  for (let i = 1; i < N; i++) { const up = h[i] - h[i - 1], dn = l[i - 1] - l[i];
    plus[i] = up > dn && up > 0 ? up : 0; minus[i] = dn > up && dn > 0 ? dn : 0;
    tr[i] = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])); }
  const rp = rma(plus, n), rm = rma(minus, n), rt = rma(tr, n), N2 = b.length;
  const dip = new Float64Array(N2).fill(NaN), dim = new Float64Array(N2).fill(NaN);
  for (let i = 0; i < N2; i++) if (Number.isFinite(rp[i]) && Number.isFinite(rt[i]) && rt[i] > 0) { dip[i] = 100 * rp[i] / rt[i]; dim[i] = 100 * rm[i] / rt[i]; }
  const dx = new Float64Array(N2).fill(NaN);
  for (let i = 0; i < N2; i++) if (Number.isFinite(dip[i]) && Number.isFinite(dim[i]) && dip[i] + dim[i] > 0) dx[i] = 100 * Math.abs(dip[i] - dim[i]) / (dip[i] + dim[i]);
  const first = dx.findIndex(Number.isFinite);
  const sub = Array.from(dx).slice(first).map(x => Number.isFinite(x) ? x : 0), adxSub = rma(sub, nsig);
  const adx = new Float64Array(N2).fill(NaN);
  for (let i = 0; i < sub.length; i++) if (Number.isFinite(adxSub[i])) adx[first + i] = adxSub[i];
  return { dip, dim, adx }; }
export function vwapRoll(b, n = 20) { const c = C(b), v = V(b), o = new Float64Array(c.length).fill(NaN);
  for (let i = n - 1; i < c.length; i++) { let pv = 0, vv = 0; for (let k = 0; k < n; k++) { pv += c[i - k] * v[i - k]; vv += v[i - k]; } o[i] = vv > 0 ? pv / vv : NaN; }
  return o; }
export function mcginley(b, n = 14) { const c = C(b), o = new Float64Array(c.length).fill(NaN), e = ema(c, n); let mg = NaN;
  for (let i = 0; i < c.length; i++) { mg = !Number.isFinite(mg) ? e[i] : mg + (c[i] - mg) / (n * Math.pow(c[i] / mg, 4)); o[i] = mg; }
  return o; }
export function atr(b, n = 14) { const h = H(b), l = L(b), c = C(b), tr = new Float64Array(c.length).fill(NaN);
  for (let i = 0; i < c.length; i++) { if (i === 0) { tr[i] = h[i] - l[i]; continue; }
    tr[i] = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])); }
  return rma(tr, n); }
export function highest(a, n) { const o = new Float64Array(a.length).fill(NaN);
  for (let i = n - 1; i < a.length; i++) { let m = -Infinity; for (let k = 0; k < n; k++) if (a[i - k] > m) m = a[i - k]; o[i] = m; } return o; }
