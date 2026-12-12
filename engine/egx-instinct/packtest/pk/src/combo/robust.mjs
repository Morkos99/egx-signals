// robustness: remove the 3 best trades of the window and see what is left
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const G={G01:'dcmid+emax_50_200+radarS+rtx',G02:'blackflag+dcmid+radarT+rtx',G03:'dcmid+obvfc+rtx+volob',G04:'bayes_int+smctl+trendmagic',G05:'btm+scalp',G06:'ema73050200+rtx+smctl+trendmagic',G07:'ats+pac+volob',G08:'apex+smctl+trendmagic',G09:'ats+frama+obvfc',G10:'ats+bayes_int+blackflag+frama',G11:'lnl+mso'};
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const runs=[[2024,2026],[2019,2023]];
for(const g of Object.keys(G)){
  const keys=G[g].split('+');
  const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,sigExit:true});
  const out=[];
  for(const [a,b] of runs){
    const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});
    const m=metrics(ctx,sim,[a,b]);
    // best 3 closed trades of this window by pnl
    const cl=sim.closed.filter(t=>t.closeYear>=a&&t.closeYear<=b).map(t=>({t,pnl:(t.proceeds||0)-(t.outlay||0)}));
    const drop=new Set(cl.sort((x,y)=>y.pnl-x.pnl).slice(0,3).map(x=>x.t.trade ? x.t.trade : null).filter(Boolean));
    const tr2=tr.filter(x=>!drop.has(x));
    const sim2=simulate(ctx,tr2,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});
    const m2=metrics(ctx,sim2,[a,b]);
    out.push(`${a}-${String(b).slice(2)}: ${m.cum.toFixed(0)}% → بدون أفضل 3 صفقات ${m2.cum.toFixed(0)}%`);
  }
  console.log(g.padEnd(4),out.join('   |   '));
}
