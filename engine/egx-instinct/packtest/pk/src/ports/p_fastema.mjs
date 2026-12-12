// fastema: close above EMA 20 (ind70/64.txt s170, emaFastBull)
import { ema } from './osc_core.mjs';
export function state(b) { return (()=>{const e=ema(b.map(x=>x[4]),20),o=new Int8Array(b.length);for(let i=0;i<b.length;i++)o[i]=Number.isFinite(e[i])&&b[i][4]>e[i]?1:0;return o;})(); }
