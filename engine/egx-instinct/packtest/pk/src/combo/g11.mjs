import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const sets=new Map();
for(const line of fs.readFileSync('/mnt/archil/buffy/work/egx-instinct/elig3.csv','utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const keys=['lnl','mso'];
const tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});
for(const w of [[2024,2026],[2019,2023],[2017,2023],[2017,2026]]){
  const m=metrics(ctx,sim,w);
  console.log(`G11 lnl+mso ${w[0]}-${w[1]} cum${m.cum.toFixed(1)}% dd${m.dd.toFixed(1)} n${m.trades} win${m.winRate.toFixed(1)} mean${m.meanPct.toFixed(2)} worst${m.worstTradePct?.toFixed?.(1)} geo${m.geo?.toFixed?.(2)}`);
}
const trNo=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
const simNo=simulate(ctx,trNo,{eligSets:sets,liqCap:0.05,wholeShares:true});
for(const w of [[2024,2026],[2019,2023]]){const m=metrics(ctx,simNo,w);console.log(`noFee ${w[0]}-${w[1]} cum${m.cum.toFixed(1)}%`);}
