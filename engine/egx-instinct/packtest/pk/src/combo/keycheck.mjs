import { loadUniverse, getState } from './measure.mjs';
const ctx=await loadUniverse();
const tk=process.argv[2], from=process.argv[3], keys=process.argv[4].split('+');
const si=ctx.stocks.findIndex(s=>s.t===tk);
const st=ctx.stocks[si];
console.log(tk,'bars',st.n,'first',st.date[0],'last',st.date[st.n-1]);
const S=keys.map(k=>getState(ctx,k)[si]);
let prev=null,start=null,days=0;
for(let i=0;i<st.n;i++){
  if(st.date[i]<from) continue;
  const v=S.map(a=>a[i]).join('');
  if(v!==prev){ if(prev!==null) console.log(' ',keys.map((k,j)=>k+':'+prev[j]).join(' '),'from',start,'to',st.date[i],`(${days} bars)`); prev=v; start=st.date[i]; days=0; }
  days++;
}
console.log(' manual:',keys.map((k,j)=>k+':'+prev[j]).join(' '),'from',start,'to',st.date[st.n-1],`(${days} bars)`);
