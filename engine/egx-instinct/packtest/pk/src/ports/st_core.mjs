// st_core.mjs — SuperTrend exactly as written in the two source files that define these keys:
// pine_saved/Joker [LuxAlgo] s231-246 and pine_saved/Xpert Algo (v4.0) s224-239 (the two functions are identical).
// Two things make it different from Pine's built-in ta.supertrend and from ind_core's supertrend(): the bands are
// anchored on the series passed in, which both sources pass as `close` (not hl2), and the direction test uses the
// previous bar's superTrend against the previous bar's upper band. direction 1 = lower band = uptrend.
import { trueRange, rma } from './ind_core.mjs';
export function supertrendSrc(b, len, factor) {
  const a = rma(trueRange(b), len), n = b.length, o = new Int8Array(n);
  let prevLower = 0, prevUpper = 0, prevST = NaN;
  for (let i = 0; i < n; i++) {
    const c = b[i][4], pc = i > 0 ? b[i - 1][4] : NaN;
    if (!Number.isFinite(a[i])) { o[i] = 0; prevLower = 0; prevUpper = 0; prevST = NaN; continue; }
    let lower = c - factor * a[i], upper = c + factor * a[i];
    const nl = Number.isFinite(prevLower) ? prevLower : 0;   // Pine nz()
    const nu = Number.isFinite(prevUpper) ? prevUpper : 0;
    lower = (lower > nl || (Number.isFinite(pc) && pc < nl)) ? lower : nl;
    upper = (upper < nu || (Number.isFinite(pc) && pc > nu)) ? upper : nu;
    const dir = (!Number.isFinite(prevST) || prevST === nu) ? (c > upper ? 1 : -1) : (c < lower ? -1 : 1);
    o[i] = dir === 1 ? 1 : 0;
    prevLower = lower; prevUpper = upper; prevST = dir === 1 ? lower : upper;
  }
  return o;
}
