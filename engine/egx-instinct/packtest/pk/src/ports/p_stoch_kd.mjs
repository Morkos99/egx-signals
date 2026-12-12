// stoch_kd: Stochastic K above D, 14/3/3 (ind70/4.txt s603-610: K = sma(stoch,3), D = sma(K,3), bull on the cross)
import { stoch,sma,bool } from './osc_core.mjs';
export function state(b) { return (()=>{const k=sma(stoch(b,14),3), d=sma(k,3);return bool(k,(a,i)=> a[i]>d[i]);})(); }
