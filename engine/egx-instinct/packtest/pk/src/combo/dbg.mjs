import { loadUniverse, getState } from './measure.mjs';
const ctx=await loadUniverse();
const si=ctx.stocks.findIndex(s=>s.t==='MPCO');
const st=ctx.stocks[si];
const keys=['ats','bayes_int','blackflag','frama'];
const S=keys.map(k=>getState(ctx,k)[si]);
const idx=st.date.indexOf('2026-06-07');
console.log('entry idx',idx,'n',st.n);
for(let j=idx;j<idx+8;j++) console.log(st.date[j], S.map(a=>a[j]).join(','));
// first j>=idx where all !=1
for(let j=idx;j<st.n;j++){ if(S.every(a=>a[j]!==1)){ console.log('first all-not-1:',st.date[j]); break; } }
