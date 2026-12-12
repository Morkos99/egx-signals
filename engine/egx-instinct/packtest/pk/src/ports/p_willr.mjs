// willr: Williams %R 14 above -80 and under -20 (ind70/64.txt s163)
import { williams,bool } from './osc_core.mjs';
export function state(b) { return bool(williams(b,14), (a,i)=> a[i]>-80 && a[i]<-20); }
