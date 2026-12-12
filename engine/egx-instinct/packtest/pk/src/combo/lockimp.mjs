import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for (const l of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=l.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const ctx=await loadUniverse({floor:false});
for (const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const GK=[['G01','dcmid+emax_50_200+radarS+rtx'],['G02','blackflag+dcmid+radarT+rtx'],['G03','dcmid+obvfc+rtx+volob'],['G05','btm+scalp'],['G07','ats+pac+volob'],['G08','apex+smctl+trendmagic']];
function run(lockBlock,windows){
  const out=[];
  for (const [gn,key] of GK){
    const keys=key.split('+');
    const tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
    const keep=lockBlock?tr.filter(t=>{const st=ctx.stocks[t.si];const b=st.bars[t.e];return !(b[2]===b[3]);}):tr;
    const sim=simulate(ctx,keep,{eligSets:sets,liqCap:0.05,wholeShares:true});
    const r=[gn];
    for (const w of windows){const m=metrics(ctx,sim,w);r.push(+m.cum.toFixed(1));}
    out.push(r);
  }
  return out;
}
console.log('base24',JSON.stringify(run(false,[[2024,2026]])));
console.log('block24',JSON.stringify(run(true,[[2024,2026]])));
console.log('base19',JSON.stringify(run(false,[[2019,2023]])));
console.log('block19',JSON.stringify(run(true,[[2019,2023]])));
