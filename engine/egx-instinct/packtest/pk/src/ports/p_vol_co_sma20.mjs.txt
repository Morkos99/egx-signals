// vol_co_sma20: volume above 1.5x its 20-bar average and the bar closed up (ind70/64.txt s222-224:
// avgVol = sma(volume,20), highVol = volume > avgVol*1.5, volBull = highVol and close > open).
import { sma } from './osc_core.mjs';
export function state(b) {
  const v = b.map(x => x[5]), av = sma(v, 20), o = new Int8Array(b.length);
  for (let i = 0; i < b.length; i++) o[i] = (Number.isFinite(av[i]) && v[i] > av[i] * 1.5 && b[i][4] > b[i][1]) ? 1 : 0;
  return o;
}
