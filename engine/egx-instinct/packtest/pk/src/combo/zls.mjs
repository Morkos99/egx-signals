import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG = '/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets = new Map();
for (const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)) {
  const p=line.trim().split(','); if (p[5]!=='TRUE') continue;
  if(!sets.has(p[0])) sets.set(p[0],new Set()); sets.get(p[0]).add(p[1]);
}
const ctx = await loadUniverse({floor:false});
for (const st of ctx.stocks){ const bad=new Uint8Array(st.n); for(let i=0;i<st.n;i++){const b=st.bars[i]; if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4]) bad[i]=1;} st.bad=bad; }
const keys=['zlema','loken','smc'];
const tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
for (const [label,w] of [['2024-26',[2024,2026]],['2019-23',[2019,2023]]]) {
  const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});
  const m=metrics(ctx,sim,w);
  console.log(label,'cum',m.cum.toFixed(1),'dd',m.dd.toFixed(1),'trades',m.trades,'win',m.winRate.toFixed(1),'mean',m.meanPct.toFixed(2),'worst',m.worstPct.toFixed(1),'exp',m.avgExposure.toFixed(0));
}
