import { loadUniverse, tradesFor } from './measure.mjs';
const ctx=await loadUniverse();
const keys=['ats','bayes_int','blackflag','frama'];
const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,variant:7});
const si=ctx.stocks.findIndex(s=>s.t==='MPCO');
const st=ctx.stocks[si];
for(const t of tr.filter(t=>t.si===si).slice(-6)) console.log('entry',st.date[t.e],'exit',st.date[t.x],'open',t.open, 'vig', (st.date[t.e]>='2022-03-01'?'<<<':''));
