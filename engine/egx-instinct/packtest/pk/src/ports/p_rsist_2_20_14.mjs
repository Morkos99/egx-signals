// rsist_2_20_14: RSI-adjusted SuperTrend, factor 2, ATR 20, RSI 14, bullish when the adjusted direction is up.
// Rule from the source: ind70/6.txt s224-267 (rst_rsiAdjustedSupertrend, function at s227-265, called at s267) and
// the plot at s338, which colours the adjusted line bullish when rst_dir2 < 0; direction2 == -1 means superdir2 is
// the lower band, i.e. an uptrend. Settings from s52-55: factor 2, ATR 20, RSI 14, RST divide by 100.
// The adjustment is the source's own: lower2 -= lower2 * aRsi and upper2 += upper2 * aRsi before the band ratchet.
import { atr, rsi } from './ind_core.mjs';
export function state(b) {
  const n = b.length, a = atr(b, 20), r = rsi(b.map(x => x[4]), 14), o = new Int8Array(n);
  let pl2 = 0, pu2 = 0, pst2 = NaN;
  for (let i = 0; i < n; i++) {
    const c = b[i][4], pc = i > 0 ? b[i - 1][4] : NaN, hl2 = (b[i][2] + b[i][3]) / 2;
    if (!Number.isFinite(a[i]) || !Number.isFinite(r[i])) { pl2 = 0; pu2 = 0; pst2 = NaN; o[i] = 0; continue; }
    const aRsi = Math.abs(r[i] - 50) / 100;
    let lower2 = hl2 - 2 * a[i], upper2 = hl2 + 2 * a[i];
    lower2 -= lower2 * aRsi; upper2 += upper2 * aRsi;
    const nl = Number.isFinite(pl2) ? pl2 : 0, nu = Number.isFinite(pu2) ? pu2 : 0;
    lower2 = (lower2 > nl || (Number.isFinite(pc) && pc < nl)) ? lower2 : nl;
    upper2 = (upper2 < nu || (Number.isFinite(pc) && pc > nu)) ? upper2 : nu;
    const dir2 = (!Number.isFinite(pst2) || pst2 === nu) ? (c > upper2 ? -1 : 1) : (c < lower2 ? 1 : -1);
    o[i] = dir2 === -1 ? 1 : 0;
    pl2 = lower2; pu2 = upper2; pst2 = dir2 === -1 ? lower2 : upper2;
  }
  return o;
}
