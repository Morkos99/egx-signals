// utsv2: "Ultimate Trading System V2 (Fastest)" — his saved copy (pine_saved, 569 lines), ported 6 Dec 2026.
// APPROXIMATION, his decision 11:51 PM (DECISIONS 128): the confidence score is built from 6 of the 8 default
// rows. The default rows are Daily ST, 4Hr ST, 1Hr ST, HMA, ROC, CMO, Aroon, Volume; the 4Hr and 1Hr supertrend
// rows (7 and 6 points) need intraday bars we do not have, so they are dropped. Max score 35 instead of 48.
// Rule (the script's own strong thresholds, lines 560-563): BUY when the score crosses to >= +25,
// SELL when it crosses to <= -25.
// Components and weights: Daily ST (supertrend 10, mult 3.0 on hl2) +/-8; HMA(21) +/-7; ROC(12) +/-6;
// CMO(14) +/-5; Aroon(14) +/-6; Volume (above sma20 and close vs open) +/-3.
function wma(src, len, n) {
  const out = new Float64Array(n).fill(NaN), den = len * (len + 1) / 2;
  for (let i = 0; i < n; i++) {
    if (i < len - 1) continue;
    let w = 0;
    for (let k = 0; k < len; k++) w += src[i - k] * (len - k);
    out[i] = w / den;
  }
  return out;
}
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const stPd = Q.stPd ?? 10, stMult = Q.stMult ?? 3.0, hmaLen = Q.hmaLen ?? 21, rocLen = Q.rocLen ?? 12;
  const cmoLen = Q.cmoLen ?? 14, aroonLen = Q.aroonLen ?? 14, volLen = Q.volLen ?? 20;
  const close = new Float64Array(n), open = new Float64Array(n), vol = new Float64Array(n), hl2 = new Float64Array(n);
  for (let i = 0; i < n; i++) { open[i] = b[i][1]; close[i] = b[i][4]; vol[i] = b[i][5] ?? 0; hl2[i] = (b[i][2] + b[i][3]) / 2; }
  // atr(stPd) rma sma-seeded
  const atr = new Float64Array(n).fill(NaN);
  { let prevC = null, acc = 0; const L = stPd;
    for (let i = 0; i < n; i++) {
      const hi = b[i][2], lo = b[i][3], c = b[i][4];
      const tr = prevC == null ? hi - lo : Math.max(hi - lo, Math.abs(hi - prevC), Math.abs(lo - prevC));
      if (i < L) { acc += tr; if (i === L - 1) atr[i] = acc / L; } else atr[i] = (atr[i - 1] * (L - 1) + tr) / L;
      prevC = c; } }
  // daily supertrend trend (+1 / -1)
  const st = new Int8Array(n);
  { let upPrev = null, dnPrev = null, trend = 1;
    for (let i = 0; i < n; i++) {
      const a = atr[i];
      if (!Number.isFinite(a)) { st[i] = 0; continue; }
      let up = hl2[i] - stMult * a, dn = hl2[i] + stMult * a;
      const u1 = upPrev == null ? up : upPrev, d1 = dnPrev == null ? dn : dnPrev;
      const c1 = i ? close[i - 1] : close[i];
      up = c1 > u1 ? Math.max(up, u1) : up;
      dn = c1 < d1 ? Math.min(dn, d1) : dn;
      trend = trend === -1 && close[i] > d1 ? 1 : trend === 1 && close[i] < u1 ? -1 : trend;
      st[i] = trend; upPrev = up; dnPrev = dn; } }
  // HMA 21: wma(2*wma(c,10) - wma(c,21), 5)
  const w10 = wma(close, Math.floor(hmaLen / 2), n), w21 = wma(close, hmaLen, n);
  const raw = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n; i++) raw[i] = 2 * w10[i] - w21[i];
  const hull = wma(raw, Math.round(Math.sqrt(hmaLen)), n);
  // volume sma
  const vma = new Float64Array(n).fill(NaN);
  { let s = 0; for (let i = 0; i < n; i++) { s += vol[i]; if (i >= volLen) s -= vol[i - volLen]; if (i >= volLen - 1) vma[i] = s / volLen; } }
  const roc = new Float64Array(n).fill(NaN), cmo = new Float64Array(n).fill(NaN);
  const aUp = new Float64Array(n).fill(NaN), aDn = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    if (i >= rocLen) roc[i] = 100 * (close[i] / close[i - rocLen] - 1);
    if (i >= cmoLen) {
      let u = 0, d = 0;
      for (let k = i - cmoLen + 1; k <= i; k++) { const ch = close[k] - close[k - 1]; if (ch > 0) u += ch; else if (ch < 0) d -= ch; }
      const t = u + d;
      cmo[i] = t === 0 ? 0 : 100 * (u - d) / t;
    }
    if (i >= aroonLen) {
      let hb = 0, lb = 0;
      const L = aroonLen + 1;
      for (let k = 0; k < L; k++) {
        const j = i - k;
        if (b[j][2] >= b[i - hb][2]) hb = k;   // bars since highest high
        if (b[j][3] <= b[i - lb][3]) lb = k;   // bars since lowest low
      }
      aUp[i] = 100 * (-hb + aroonLen) / aroonLen;
      aDn[i] = 100 * (-lb + aroonLen) / aroonLen;
    }
  }
  let pos = 0, prevScore = null;
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(hull[i]) || !Number.isFinite(roc[i]) || !Number.isFinite(cmo[i]) || !Number.isFinite(aUp[i])) { o[i] = 0; continue; }
    let score = 0;
    if (st[i] === 1) score += 8; else if (st[i] === -1) score -= 8;
    if (close[i] > hull[i] && hull[i] > hull[i - 1]) score += 7; else if (close[i] < hull[i] && hull[i] < hull[i - 1]) score -= 7;
    if (roc[i] > 0 && roc[i] > roc[i - 1]) score += 6; else if (roc[i] < 0 && roc[i] < roc[i - 1]) score -= 6;
    if (cmo[i] > 0 && cmo[i] < 50) score += 5; else if (cmo[i] < 0 && cmo[i] > -50) score -= 5;
    if (aUp[i] > aDn[i] && aUp[i] > 70) score += 6; else if (aDn[i] > aUp[i] && aDn[i] > 70) score -= 6;
    const highVol = Number.isFinite(vma[i]) ? vol[i] > vma[i] : false;
    if (highVol && close[i] > open[i]) score += 3; else if (highVol && close[i] < open[i]) score -= 3;
    if (prevScore != null) {
      if (score >= 25 && !(prevScore >= 25)) pos = 1;
      else if (score <= -25 && !(prevScore <= -25)) pos = 0;
    }
    prevScore = score;
    o[i] = pos;
  }
  return o;
}
