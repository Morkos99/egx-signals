// triple_zlema: AlgoAlpha ZLEMA 50 with a 1.1 ATR band; the trend flag turns up when the close crosses
// above the ZLEMA plus the band (ind70/10.txt s131-147: aaZLEMA, aaBand, trend1).
import { ema, atr, highest } from './osc_core.mjs';
export function state(b) {
  const c = b.map(x => x[4]), lag = Math.floor((50 - 1) / 2);
  const src = c.map((x, i) => i >= lag ? x + (x - c[i - lag]) : NaN);
  const z = ema(src, 50), band = highest(atr(b, 50), 150).map(x => x * 1.1);
  const o = new Int8Array(b.length); let trend = 0;
  for (let i = 1; i < b.length; i++) {
    if (Number.isFinite(z[i]) && Number.isFinite(band[i])) {
      if (c[i] > z[i] + band[i] && c[i - 1] <= z[i - 1] + band[i - 1]) trend = 1;
      else if (c[i] < z[i] - band[i] && c[i - 1] >= z[i - 1] - band[i - 1]) trend = -1;
    }
    o[i] = trend === 1 ? 1 : 0;
  }
  return o;
}
