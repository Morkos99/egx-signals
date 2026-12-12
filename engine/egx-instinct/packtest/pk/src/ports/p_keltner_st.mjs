// keltner_st: close above the Keltner basis, EMA 10 (utsv2 s207-213: basis = ema(close, keltnerLength), keltnerBullish = close > basis; length 10 per the key name)
import { ema } from './osc_core.mjs';
export function state(b) { return (()=>{const e=ema(b.map(x=>x[4]),10),o=new Int8Array(b.length);for(let i=0;i<b.length;i++)o[i]=Number.isFinite(e[i])&&b[i][4]>e[i]?1:0;return o;})(); }
