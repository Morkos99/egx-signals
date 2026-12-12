// cmo14: CMO 14 between 0 and 50 (utsv2 s262)
import { cmo,bool } from './osc_core.mjs';
export function state(b) { return bool(cmo(b,14), (a,i)=> a[i]>0 && a[i]<50); }
