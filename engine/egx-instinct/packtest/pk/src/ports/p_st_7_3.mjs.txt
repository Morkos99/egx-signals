// st_7_3: SuperTrend 7/3 (ind70/64.txt s134 fourHourST = SuperTrend(7, 3.0, "240"), inputs s54-55).
// APPROXIMATION (item 66, same as the amts port): a 4H series cannot be rebuilt from daily bars, so it is
// computed on the daily series with its own 7/3 parameters.
import { supertrend } from './ind_core.mjs';
export function state(b) {
  const s = supertrend(b, 7, 3), o = new Int8Array(b.length);
  for (let i = 0; i < b.length; i++) o[i] = Number.isFinite(s.up[i]) ? 1 : 0;
  return o;
}
