import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const G={G06:'ema73050200+rtx+smctl+trendmagic',G08:'apex+smctl+trendmagic',G09:'ats+frama+obvfc',G11:'lnl+mso'};
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
function conc(tr){
  const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});
  const m=metrics(ctx,sim,[2024,2026]);
  const pn=sim.closed.map(t=>(t.proceeds||0)-(t.outlay||0));
  const tot=pn.reduce((a,b)=>a+b,0);
  const top=pn.slice().sort((a,b)=>b-a);
  return {cum:+m.cum.toFixed(0),n:pn.length,top1:tot>0?+((top[0]/tot)*100).toFixed(0):null,top3:tot>0?+((top.slice(0,3).reduce((a,b)=>a+b,0)/tot)*100).toFixed(0):null};
}
for(const g of Object.keys(G)){
  const keys=G[g].split('+');
  const b=conc(tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,sigExit:true}));
  const t=conc(tradesFor(ctx,{keys,exitKeys:['apex'],variant:19,trailPct:0.25,limitUp:0.195}));
  console.log(`${g}  2024-26  signal ${b.cum}% n${b.n} top1 ${b.top1}% top3 ${b.top3}%  |  double ${t.cum}% n${t.n} top1 ${t.top1}% top3 ${t.top3}%`);
}
