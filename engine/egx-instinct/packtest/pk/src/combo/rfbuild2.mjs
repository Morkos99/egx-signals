import fs from 'fs';
import { loadUniverse } from './measure.mjs';
const ctx = await loadUniverse(); const stocks = ctx.stocks;
const ema=(a,L)=>{const k=2/(L+1);const o=new Array(a.length).fill(NaN);let p=NaN;for(let i=0;i<a.length;i++){if(isNaN(a[i])){o[i]=p;continue;}p=isNaN(p)?a[i]:a[i]*k+p*(1-k);o[i]=p;}return o;};
const parts=[]; let total=0;
for (const st of stocks){
  const c=st.bars.map(x=>x[4]); const n=c.length, per=100, mult=4;
  const d=c.map((x,i)=>i===0?NaN:Math.abs(x-c[i-1])); const avr=ema(d,per); const smrng=ema(avr,per*2-1).map(x=>x*mult);
  const filt=new Array(n).fill(NaN); const up=new Array(n).fill(0),dn=new Array(n).fill(0);
  for(let i=0;i<n;i++){const pf=i===0||isNaN(filt[i-1])?0:filt[i-1];const r=smrng[i];if(!isNaN(r))filt[i]=c[i]>pf?(c[i]-r<pf?pf:c[i]-r):(c[i]+r>pf?pf:c[i]+r);
    if(i>0){const f1=filt[i-1];if(filt[i]>f1){up[i]=up[i-1]+1;dn[i]=0;}else if(filt[i]<f1){dn[i]=dn[i-1]+1;up[i]=0;}else{up[i]=up[i-1];dn[i]=dn[i-1];}}}
  const lc=new Array(n).fill(false), sc=new Array(n).fill(false), ci=new Array(n).fill(0);
  for(let i=0;i<n;i++){lc[i]=!isNaN(filt[i])&&c[i]>filt[i]&&up[i]>0; sc[i]=!isNaN(filt[i])&&c[i]<filt[i]&&dn[i]>0; ci[i]=lc[i]?1:sc[i]?-1:(i>0?ci[i-1]:0);}
  const o=new Int8Array(n); let pos=0;
  for(let i=0;i<n;i++){ const buy=lc[i]&&(i>0?ci[i-1]:0)===-1; const sell=sc[i]&&(i>0?ci[i-1]:0)===1;
    if(pos===0&&buy)pos=1; else if(pos===1&&sell)pos=0; o[i]=pos; }
  parts.push(Buffer.from(o.buffer)); total+=n;
}
fs.writeFileSync('state_cache/rf_flip.bin', Buffer.concat(parts));
console.log('wrote',total);
