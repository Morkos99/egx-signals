import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const G={G01:'dcmid+emax_50_200+radarS+rtx',G02:'blackflag+dcmid+radarT+rtx',G03:'dcmid+obvfc+rtx+volob',G04:'bayes_int+smctl+trendmagic',G05:'btm+scalp',G06:'ema73050200+rtx+smctl+trendmagic',G07:'ats+pac+volob',G08:'apex+smctl+trendmagic',G09:'ats+frama+obvfc',G10:'ats+bayes_int+blackflag+frama',G11:'lnl+mso'};
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const W=[[2019,2021],[2022,2023],[2024,2026]];
const out=[['group','period','ret','trades','win','dd']];
for(const [g,str] of Object.entries(G)){
  const keys=str.split('+');
  const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,variant:12,trailIdx:5});
  const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});
  for(const w of W){const m=metrics(ctx,sim,w);out.push([g,`${w[0]}-${w[1]}`,m.cum.toFixed(1),m.trades,m.winRate.toFixed(1),m.dd.toFixed(1)]);}
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/inst5/ours_vs_ref.csv',out.map(r=>r.join(',')).join('\n'));
console.log(out.map(r=>r.join(',')).join('\n'));
