// triple_zlma: ChartPrime Zero-Lag MA 15; the trend flag turns up when the ZLMA crosses above the EMA
// (ind70/10.txt s156-168: cpEMA, cpZLMA, trend2).
import { ema } from './osc_core.mjs';
export function state(b) {
  const c = b.map(x => x[4]), e = ema(c, 15);
  const src = c.map((x, i) => Number.isFinite(e[i]) ? x + (x - e[i]) : NaN);
  const z = ema(src, 15), o = new Int8Array(b.length); let trend = 0;
  for (let i = 1; i < b.length; i++) {
    if (Number.isFinite(z[i]) && Number.isFinite(e[i]) && Number.isFinite(z[i - 1]) && Number.isFinite(e[i - 1])) {
      if (z[i] > e[i] && z[i - 1] <= e[i - 1]) trend = 1;
      else if (z[i] < e[i] && z[i - 1] >= e[i - 1]) trend = -1;
    }
    o[i] = trend === 1 ? 1 : 0;
  }
  return o;
}
