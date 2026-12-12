import fs from 'fs';
import { loadUniverse } from './measure.mjs';
const ctx = await loadUniverse(); const stocks = ctx.stocks;
const keys=['rf','lnl','ao','mso'];
const S={};
for(const k of keys){const buf=fs.readFileSync('state_cache/'+k+'.bin');let off=0;const arr=[];for(const st of stocks){arr.push(new Int8Array(buf.buffer,buf.byteOffset+off,st.n));off+=st.n;}S[k]=arr;}
let tot=0; const longBars={}; for(const k of keys) longBars[k]=0;
const both={}; for(const a of keys)for(const b of keys) if(a<b) both[a+'+'+b]=0;
let all4=0;
for(let si=0;si<stocks.length;si++){const st=stocks[si];
 for(let i=0;i<st.n;i++){tot++; if(i<st.i0)continue; for(const k of keys) if(S[k][si][i]===1)longBars[k]++;
  if(keys.every(k=>S[k][si][i]===1))all4++;
  for(const a of keys)for(const b of keys) if(a<b && S[a][si][i]===1&&S[b][si][i]===1)both[a+'+'+b]++;
 }}
console.log('bars',tot);
for(const k of keys) console.log(k,'long%', (100*longBars[k]/tot).toFixed(1));
for(const p in both) console.log(p,'%', (100*both[p]/tot).toFixed(1));
console.log('all4 %', (100*all4/tot).toFixed(1), 'all4 bars', all4);
