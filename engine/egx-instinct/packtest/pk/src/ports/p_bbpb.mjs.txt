// bbpb: Bollinger 20/2, close above the middle band and under the upper (ind70/62.txt s246 bbBull; s86-87 bbLength 20, bbMult 2)
import { sma } from './osc_core.mjs';
export function state(b) { return (()=>{const c=b.map(x=>x[4]), mid=sma(c,20), o=new Int8Array(b.length);
  for(let i=0;i<b.length;i++){ if(!Number.isFinite(mid[i])||i<19) continue; let s=0; for(let k=0;k<20;k++) s+=(c[i-k]-mid[i])*(c[i-k]-mid[i]); const sd=Math.sqrt(s/20), up=mid[i]+2*sd; o[i]=(c[i]>mid[i]&&c[i]<up)?1:0; } return o;})(); }
