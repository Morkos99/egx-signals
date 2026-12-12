// vwap20: close above a rolling 20-bar VWAP (ind70/63.txt s566 vwapBull; ta.vwap is session-anchored and degenerates on daily bars, so a rolling 20-bar VWAP is used, the same approximation as the amts port)
import { vwapRoll } from './osc_core.mjs';
export function state(b) { return (()=>{const v=vwapRoll(b,20),o=new Int8Array(b.length);for(let i=0;i<b.length;i++)o[i]=Number.isFinite(v[i])&&b[i][4]>v[i]?1:0;return o;})(); }
