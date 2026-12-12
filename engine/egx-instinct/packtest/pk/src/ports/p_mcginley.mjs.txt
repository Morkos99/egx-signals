// mcginley: close above the McGinley dynamic, length 14 (ind70/29.txt s1641-1647: mg recursion, md_long = close > mg)
import { mcginley } from './osc_core.mjs';
export function state(b) { return (()=>{const m=mcginley(b,14),o=new Int8Array(b.length);for(let i=0;i<b.length;i++)o[i]=Number.isFinite(m[i])&&b[i][4]>m[i]?1:0;return o;})(); }
