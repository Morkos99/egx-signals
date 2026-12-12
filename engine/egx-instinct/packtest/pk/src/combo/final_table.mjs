import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for (const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){
  const p=line.trim().split(',');
  if(p[5]!=='TRUE') continue;
  if(!sets.has(p[0])) sets.set(p[0],new Set());
  sets.get(p[0]).add(p[1]);
}
const ctx = await loadUniverse({floor:false});
for (const st of ctx.stocks){
  const bad=new Uint8Array(st.n);
  for(let i=0;i<st.n;i++){const b=st.bars[i]; if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4]) bad[i]=1;}
  st.bad=bad;
}
const COMBOS=['bayes_int+smctl+trendmagic','blackflag+dcmid+radarT+rtx','dcmid+emax_50_200+radarS+rtx','dcmid+obvfc+rtx+volob','btm+scalp','ema73050200+rtx+smctl+trendmagic','ats+pac+volob','apex+smctl+trendmagic','ats+frama+obvfc','ats+bayes_int+blackflag+frama','arrsi+blackflag+cdst+cts+mso+scalp+scm+utlr+zlema+zlts'];
const P=[[2019,2021],[2022,2023],[2024,2026],[2019,2026]];
const rows=[];
for(const c of COMBOS){
  const keys=c.split('+');
  const tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
  const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05});
  const r={group:c,trades:tr.length,blockedUniv:sim.blocked.univ,blockedSlots:sim.blocked.slots};
  for(const w of P){
    const m=metrics(ctx,sim,w);
    r[`${w[0]}-${w[1]}`]={cum:+m.cum.toFixed(1),dd:+m.dd.toFixed(1),n:m.trades,win:+m.winRate.toFixed(1),mean:+m.meanPct.toFixed(2),worst:+m.worstPct.toFixed(1),best:+m.bestPct.toFixed(1)};
  }
  rows.push(r); console.log(c, JSON.stringify(r));
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/final_results_bad710.json',JSON.stringify(rows,null,1));
console.log('done');
