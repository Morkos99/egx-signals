// dmiax: DMI 14, DI+ at or above DI- and ADX at or above 25 (ind70/4.txt s507 dmiBull, s189 strongTrend 25)
import { dmi,bool } from './osc_core.mjs';
export function state(b) { return (()=>{const m=dmi(b,14,14);return bool(m.dip,(a,i)=> a[i]>=m.dim[i] && m.adx[i]>=25);})(); }
