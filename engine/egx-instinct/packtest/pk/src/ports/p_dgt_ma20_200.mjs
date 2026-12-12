// dgt_ma20_200: SMA 20 above SMA 200 on close (ind70/4.txt s500-502 the golden/death cross alarm, s143-155 maType SMA, 20/200)
import { sma } from './osc_core.mjs';
export function state(b) { return (()=>{const c=b.map(x=>x[4]),f=sma(c,20),s=sma(c,200),o=new Int8Array(b.length);for(let i=0;i<b.length;i++)o[i]=Number.isFinite(f[i])&&Number.isFinite(s[i])&&f[i]>s[i]?1:0;return o;})(); }
