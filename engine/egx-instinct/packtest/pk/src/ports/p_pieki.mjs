// pieki: "[Pieki Algo] Signals And Overlays | [V.2.0]" — his saved copy (pine_saved, 985 lines), ported 6 Dec 2026 (item 81, the 20).
// Defaults: Show Signals on, Sensitivity 4.238, Signal Filter "None". With filter "None" the script's own BUY/SELL
// are the QQE events only (line 314/315): qqeLong / qqeShort. The Trend Tracer, Reversal Zones and Cloud are
// alternative filters that fire their own labels instead, and are not used at the default.
// QQE: RSI 14 (Wilder), smoothed by EMA 3, band width = EMA27(EMA27(|smoothed[1] - smoothed|)) * 4.238.
// State: 1 after a qqeLong (trailing line first closes below RSI), 0 after qqeShort, else hold.
function ema(src, len) {
  const n = src.length, out = new Float64Array(n), a = 2 / (len + 1);
  for (let i = 0; i < n; i++) out[i] = i === 0 ? src[0] : a * src[i] + (1 - a) * out[i - 1];
  return out;
}
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const rsiLen = Q.rsiLen ?? 14, smooth = Q.smooth ?? 3, sens = Q.sens ?? 4.238;
  const wilders = rsiLen * 2 - 1;
  // Wilder RSI
  const rsi = new Float64Array(n).fill(NaN);
  let ag = 0, al = 0;
  for (let i = 1; i < n; i++) {
    const c = b[i][4], p = b[i - 1][4];
    const ch = c - p, g = ch > 0 ? ch : 0, l = ch < 0 ? -ch : 0;
    if (i <= rsiLen) {
      ag += g / rsiLen; al += l / rsiLen;
      if (i === rsiLen) rsi[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
    } else {
      ag = (ag * (rsiLen - 1) + g) / rsiLen; al = (al * (rsiLen - 1) + l) / rsiLen;
      rsi[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
    }
  }
  const start = rsiLen;
  const rs = new Float64Array(n).fill(NaN);
  let prevE = null;
  for (let i = start; i < n; i++) {
    const a = 2 / (smooth + 1);
    rs[i] = prevE == null ? rsi[i] : a * rsi[i] + (1 - a) * prevE;
    prevE = rs[i];
  }
  const diff = new Float64Array(n).fill(NaN);
  for (let i = start + 1; i < n; i++) diff[i] = Math.abs(rs[i - 1] - rs[i]);
  const m1 = new Float64Array(n).fill(NaN), m2 = new Float64Array(n).fill(NaN);
  { const a = 2 / (wilders + 1); let p = null;
    for (let i = start + 1; i < n; i++) { m1[i] = p == null ? diff[i] : a * diff[i] + (1 - a) * p; p = m1[i]; } }
  { const a = 2 / (wilders + 1); let p = null;
    for (let i = start + 1; i < n; i++) { m2[i] = p == null ? m1[i] : a * m1[i] + (1 - a) * p; p = m2[i]; } }
  const dar = new Float64Array(n).fill(NaN);
  for (let i = start + 1; i < n; i++) dar[i] = m2[i] * sens;
  // bands + trend, exactly as the script writes them (var seeds 0, nz(trend1[1], 1))
  const lb = new Float64Array(n), sb = new Float64Array(n), tr = new Int8Array(n);
  let pos = 0;
  for (let i = 0; i < n; i++) {
    const r = rs[i], d = dar[i];
    if (!Number.isFinite(r) || !Number.isFinite(d)) { o[i] = 0; continue; }
    const r1 = i ? rs[i - 1] : NaN, l1 = i ? lb[i - 1] : 0, s1 = i ? sb[i - 1] : 0;
    const newL = r - d, newS = r + d;
    lb[i] = (r1 > l1 && r > l1) ? Math.max(l1, newL) : newL;
    sb[i] = (r1 < s1 && r < s1) ? Math.min(s1, newS) : newS;
    // cross_1 = ta.cross(longband[1], RSIndex)
    let cross1 = false;
    if (i >= 2) { const x = lb[i - 1], y = r, x1 = lb[i - 2], y1 = r1;
      cross1 = (x1 <= y1 && x > y) || (x1 >= y1 && x < y); }
    // ta.cross(RSIndex, shortband[1])
    let crossS = false;
    if (i >= 2) { const x = r, y = sb[i - 1], x1 = r1, y1 = sb[i - 2];
      crossS = (x1 <= y1 && x > y) || (x1 >= y1 && x < y); }
    tr[i] = crossS ? 1 : cross1 ? -1 : (i ? (tr[i - 1] || 1) : 1);
    const tl = tr[i] === 1 ? lb[i] : sb[i];
    const longEvent = tl < r, shortEvent = tl > r;
    if (longEvent) pos = 1; else if (shortEvent) pos = 0;
    o[i] = pos;
  }
  return o;
}
