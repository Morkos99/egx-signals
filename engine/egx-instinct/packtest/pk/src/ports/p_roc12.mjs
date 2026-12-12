// roc12: ROC 12 positive and rising (utsv2 s255)
import { roc,bool } from './osc_core.mjs';
export function state(b) { return bool(roc(b,12), (a,i)=> a[i]>0 && a[i]>a[i-1]); }
