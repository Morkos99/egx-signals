import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const sets=new Map();
for(const line of fs.readFileSync('/mnt/archil/buffy/work/egx-instinct/elig3.csv','utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const T=[['rf'],['lnl'],['ao'],['mso'],['rf','lnl'],['rf','ao'],['rf','mso'],['lnl','ao'],['lnl','mso'],['ao','mso'],['rf','lnl','ao','mso']];
for(const keys of T){
  const tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
  const out=[];
  for(const w of [[2024,2026],[2019,2023]]){
    const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});
    const m=metrics(ctx,sim,w);
    out.push(`${w[0]}-${String(w[1]).slice(2)} ${m.cum.toFixed(0)}% dd${m.dd.toFixed(0)} n${m.trades} w${m.winRate.toFixed(0)}`);
  }
  console.log(keys.join('+').padEnd(16), out.join(' | '));
}
