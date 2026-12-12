// mfi: MFI 14 between 20 and 80 and rising (ind70/64.txt s158)
import { mfi,bool } from './osc_core.mjs';
export function state(b) { return bool(mfi(b,14), (a,i)=> a[i]>20 && a[i]<80 && a[i]>a[i-1]); }
