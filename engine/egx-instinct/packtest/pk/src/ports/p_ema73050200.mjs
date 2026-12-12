// ema73050200: EMA 7 above EMA 30 and EMA 50 above EMA 200 (ind70/5.txt s519-520 buy_cond3 and buy_cond4, s39-44 EMA and 7/30/50/200)
import { ema } from './osc_core.mjs';
export function state(b) { return (()=>{const c=b.map(x=>x[4]),a=ema(c,7),bb=ema(c,30),cc=ema(c,50),d=ema(c,200),o=new Int8Array(b.length);
  for(let i=0;i<b.length;i++)o[i]=(Number.isFinite(d[i])&&a[i]>bb[i]&&cc[i]>d[i])?1:0; return o;})(); }
