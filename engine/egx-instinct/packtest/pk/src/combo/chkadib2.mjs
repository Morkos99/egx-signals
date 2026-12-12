import { loadUniverse, tradesFor } from './measure.mjs';
const G={G11:'lnl+mso',G01:'dcmid+emax_50_200+radarS+rtx',G07:'ats+pac+volob'};
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const si=ctx.stocks.findIndex(s=>s.t==='ADIB'); const st=ctx.stocks[si];
let bi=-1; for(let i=0;i<st.n;i++) if(st.date[i]==='2025-11-10') bi=i;
for(const g of Object.keys(G)){
  const tr=tradesFor(ctx,{keys:G[g].split('+'),exitKeys:G[g].split('+'),limitUp:0.195,sigExit:true});
  for(const t of tr.filter(x=>x.si===si && x.e<=bi && bi<=x.x)){
    const ep=st.c[t.e]*1.005, xp=st.c[t.x]*0.995;
    const fixed=ep*0.8702;
    console.log(g,'entry',st.date[t.e],ep.toFixed(3),'exit',st.date[t.x],xp.toFixed(3),'pct',((xp/ep-1)*100).toFixed(1)+'%','fixed-entry pct',((xp/fixed-1)*100).toFixed(1)+'%');
  }
}
