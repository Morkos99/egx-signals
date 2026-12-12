// stoch8020: Stochastic K above D and K under 80 (ind70/64.txt s148, K=sma(stoch,3), D=sma(K,3))
import { stoch,sma,bool } from './osc_core.mjs';
export function state(b) { return (()=>{const k=sma(stoch(b,14),3), d=sma(k,3);return bool(k,(a,i)=> a[i]>d[i] && a[i]<80);})(); }
