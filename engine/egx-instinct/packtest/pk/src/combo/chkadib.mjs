import fs from 'fs';
import { loadUniverse, tradesFor } from './measure.mjs';
const G={G11:'lnl+mso',G01:'dcmid+emax_50_200+radarS+rtx',G02:'blackflag+dcmid+radarT+rtx',G03:'dcmid+obvfc+rtx+volob',G04:'bayes_int+smctl+trendmagic',G05:'btm+scalp',G06:'ema73050200+rtx+smctl+trendmagic',G07:'ats+pac+volob',G08:'apex+smctl+trendmagic',G09:'ats+frama+obvfc',G10:'ats+bayes_int+blackflag+frama'};
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const si=ctx.stocks.findIndex(s=>s.t==='ADIB'); const st=ctx.stocks[si];
const D='2025-11-10'; let bi=-1; for(let i=0;i<st.n;i++) if(st.date[i]===D) bi=i;
console.log('ADIB idx',si,'bar',bi,'close',st.c[bi],'prev',st.c[bi-1]);
for(const g of Object.keys(G)){
  const tr=tradesFor(ctx,{keys:G[g].split('+'),exitKeys:G[g].split('+'),limitUp:0.195,sigExit:true});
  const hit=tr.filter(t=>t.si===si && t.e<=bi && bi<=t.x);
  console.log(g, 'ADIB trades', tr.filter(t=>t.si===si).length, 'open across 10/11/2025:', hit.length);
}
