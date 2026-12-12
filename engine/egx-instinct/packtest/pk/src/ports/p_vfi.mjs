// Volume Flow Indicator [LazyBear], defaults length 130, coef 0.2, vcoef 2.5, signal 5, no smoothing.
// State: long while VFI is above its 5-period EMA.
export function state(b, Q = {}) { const n = b.length, o = new Int8Array(n), L = Q.len ?? 130, COEF = Q.coef ?? 0.2, VC = Q.vcoef ?? 2.5, SL = Q.sl ?? 5;
  const typ = b.map(x => (x[2] + x[3] + x[4]) / 3), inter = new Array(n).fill(0);
  for (let i = 1; i < n; i++) inter[i] = Math.log(typ[i]) - Math.log(typ[i - 1]);
  const sd = new Array(n).fill(0);
  for (let i = 0; i < n; i++) { if (i < 30) { sd[i] = 0; continue; } let m = 0; for (let j = i - 29; j <= i; j++) m += inter[j]; m /= 30;
    let v = 0; for (let j = i - 29; j <= i; j++) v += (inter[j] - m) ** 2; sd[i] = Math.sqrt(v / 30); }
  const vsum = new Array(n).fill(0); let run = 0; for (let i = 0; i < n; i++) { run += b[i][5] || 0; if (i >= L) run -= b[i - L][5] || 0; vsum[i] = run / L; }
  let vcpSum = 0; const vcp = new Array(n).fill(0);
  for (let i = 1; i < n; i++) { const cutoff = COEF * sd[i] * b[i][4], vave = i >= 1 ? vsum[i - 1] : 0, vmax = vave * VC; const vc = Math.min(b[i][5] || 0, vmax);
    const mf = typ[i] - typ[i - 1]; vcp[i] = mf > cutoff ? vc : mf < -cutoff ? -vc : 0; }
  const vfi = new Array(n).fill(0); for (let i = 0; i < n; i++) { vcpSum += vcp[i]; if (i >= L) vcpSum -= vcp[i - L]; const vave = vsum[i] || 1; vfi[i] = vcpSum / vave; }
  // sma(vfi,3) then ema(...,5)
  const s3 = new Array(n).fill(0); for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let j = Math.max(0, i - 2); j <= i; j++) { s += vfi[j]; c++; } s3[i] = s / c; }
  let em = s3[0]; for (let i = 0; i < n; i++) { em = i ? em + 2 / (SL + 1) * (s3[i] - em) : s3[i]; o[i] = i > L + 30 && s3[i] > em ? 1 : 0; }
  return o; }
