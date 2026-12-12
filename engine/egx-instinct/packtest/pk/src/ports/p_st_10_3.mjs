// st_10_3: SuperTrend 10/3 bullish (ind70/64.txt s135 currentST = SuperTrend(10, 3.0), inputs at s56-57).
import { supertrend } from './ind_core.mjs';
export function state(b) {
  const s = supertrend(b, 10, 3), o = new Int8Array(b.length);
  for (let i = 0; i < b.length; i++) o[i] = Number.isFinite(s.up[i]) ? 1 : 0;
  return o;
}
