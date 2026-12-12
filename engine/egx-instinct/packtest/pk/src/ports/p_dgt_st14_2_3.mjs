// dgt_st14_2_3: Dual SuperTrend 14 with multipliers 2 and 3, bullish when price is above BOTH lines
// (ind70/4.txt s565-572: bullST = source > superTrendIchi and source > superTrendDMI, inputs s238-255).
import { supertrend } from './ind_core.mjs';
export function state(b) {
  const a = supertrend(b, 14, 2), c = supertrend(b, 14, 3), o = new Int8Array(b.length);
  for (let i = 0; i < b.length; i++) {
    const sa = Number.isFinite(a.up[i]) ? a.up[i] : a.dn[i];
    const sc = Number.isFinite(c.up[i]) ? c.up[i] : c.dn[i];
    o[i] = (Number.isFinite(sa) && Number.isFinite(sc) && b[i][4] > sa && b[i][4] > sc) ? 1 : 0;
  }
  return o;
}
