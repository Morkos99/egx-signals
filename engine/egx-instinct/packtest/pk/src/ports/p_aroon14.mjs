// aroon14: Aroon up above down and above 70 (utsv2 s268)
import { aroon,bool } from './osc_core.mjs';
export function state(b) { return (()=>{const a=aroon(b,14);return bool(a.up,(x,i)=> x[i]>a.dn[i] && x[i]>70);})(); }
