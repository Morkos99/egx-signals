// rsi5070: RSI 14 in 50..70 (ind70/64.txt s137: rsiBull = rsiVal > 50 and rsiVal < 70)
import { rsi,bool } from './osc_core.mjs';
export function state(b) { return bool(rsi(b,14), (a,i)=> a[i]>50 && a[i]<70); }
