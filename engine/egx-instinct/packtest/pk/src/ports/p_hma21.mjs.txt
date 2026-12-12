// hma21: close above HMA 21 and HMA rising (ind70/64.txt s177)
import { hma,bool } from './osc_core.mjs';
export function state(b) { return (()=>{const h=hma(b,21);return bool(h,(a,i)=> b[i][4]>a[i] && a[i]>a[i-1]);})(); }
