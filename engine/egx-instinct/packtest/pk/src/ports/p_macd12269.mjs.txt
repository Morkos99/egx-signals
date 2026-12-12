// macd12269: MACD 12/26/9 line above signal and histogram positive (ind70/64.txt s142)
import { macd,bool } from './osc_core.mjs';
export function state(b) { return (()=>{const m=macd(b,12,26,9);return bool(m.line,(a,i)=> a[i]>m.signal[i] && m.hist[i]>0);})(); }
