import fs from 'fs';
import { loadUniverse } from './measure.mjs';
const ctx = await loadUniverse();
const stocks = ctx.stocks;
const buf = fs.readFileSync('state_cache/rf.bin');
let off = 0; const cached = [];
for (const st of stocks) { cached.push(new Int8Array(buf.buffer, buf.byteOffset + off, st.n)); off += st.n; }
const ema = (a, L) => { const k = 2/(L+1); const o = new Array(a.length).fill(NaN); let p = NaN; for (let i=0;i<a.length;i++){ if (isNaN(a[i])) { o[i]=p; continue;} p = isNaN(p) ? a[i] : a[i]*k + p*(1-k); o[i]=p; } return o; };
function pineRF(c, per=100, mult=4) {
  const n = c.length;
  const d = c.map((x,i)=> i===0 ? NaN : Math.abs(x-c[i-1]));
  const avr = ema(d, per);
  const smrng = ema(avr, per*2-1).map(x=>x*mult);
  const filt = new Array(n).fill(NaN); const up = new Array(n).fill(0), dn = new Array(n).fill(0);
  for (let i=0;i<n;i++){
    const pf = i===0 || isNaN(filt[i-1]) ? 0 : filt[i-1]; const r = smrng[i];
    if (!isNaN(r)) filt[i] = c[i] > pf ? (c[i]-r < pf ? pf : c[i]-r) : (c[i]+r > pf ? pf : c[i]+r);
    if (i>0) { const f1 = filt[i-1]; if (filt[i]>f1) { up[i]=up[i-1]+1; dn[i]=0; } else if (filt[i]<f1) { dn[i]=dn[i-1]+1; up[i]=0; } else { up[i]=up[i-1]; dn[i]=dn[i-1]; } }
  }
  const longCond = new Array(n).fill(false), shortCond = new Array(n).fill(false), ci = new Array(n).fill(0);
  for (let i=0;i<n;i++){ longCond[i] = !isNaN(filt[i]) && c[i]>filt[i] && up[i]>0; shortCond[i] = !isNaN(filt[i]) && c[i]<filt[i] && dn[i]>0; ci[i] = longCond[i] ? 1 : shortCond[i] ? -1 : (i>0?ci[i-1]:0); }
  const st = new Int8Array(n);
  for (let i=0;i<n;i++) st[i] = longCond[i] ? 1 : 0;
  const flip = new Int8Array(n);
  for (let i=0;i<n;i++) flip[i] = longCond[i] && (i>0?ci[i-1]:0) === -1 ? 1 : 0;
  return { st, flip, n: n };
}
let diffState=0, diffFlip=0, flipCount=0, stateBars=0, tot=0, tickersDiff=[];
for (let si=0; si<stocks.length; si++){
  const st = stocks[si]; const c = st.bars.map(x=>x[4]);
  const r = pineRF(c); let d=0, df=0;
  for (let i=0;i<st.n;i++){ tot++; if (r.st[i]!==cached[si][i]) d++; if (r.flip[i]!==(cached[si][i]===1 && (i===0||cached[si][i-1]!==1)?1:0)) df++; if (r.flip[i]) flipCount++; if (r.st[i]) stateBars++; }
  diffState+=d; diffFlip+=df; if (d) tickersDiff.push(st.t+':'+d);
}
console.log('bars',tot,'stateDiff',diffState,'flipVsCachedTransitionDiff',diffFlip,'flipBars',flipCount,'longBars',stateBars,'tickersWithDiff',tickersDiff.slice(0,10));
