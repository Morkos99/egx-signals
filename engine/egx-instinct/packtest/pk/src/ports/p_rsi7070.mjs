// rsi7070: RSI 14 under 70 (ind70/5.txt s521 buy_cond8 = rsi < rsi_overbought, s52 rsi_overbought 70, s51 rsi_length 14)
import { rsi,bool } from './osc_core.mjs';
export function state(b) { return bool(rsi(b,14), (a,i)=> a[i]<70); }
