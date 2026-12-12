import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for (const l of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=l.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const ctx=await loadUniverse({floor:false});
const GK=[['G01','dcmid+emax_50_200+radarS+rtx'],['G02','blackflag+dcmid+radarT+rtx'],['G03','dcmid+obvfc+rtx+volob'],['G04','bayes_int+smctl+trendmagic'],['G05','btm+scalp'],['G06','ema73050200+rtx+smctl+trendmagic'],['G07','ats+pac+volob'],['G08','apex+smctl+trendmagic'],['G09','ats+frama+obvfc'],['G10','ats+bayes_int+blackflag+frama']];
for (const [gn,key] of GK){
  const keys=key.split('+');
  const row=[gn];
  for (const lim of [0, 0.195]){
    const tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true,limitUp:lim,deferLockedExit:true});
    const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true});
    const a=metrics(ctx,sim,[2024,2026]), b=metrics(ctx,sim,[2019,2023]);
    row.push(`${lim?'new':'old'} 24-26 ${a.cum.toFixed(0)} n${a.trades} | 19-23 ${b.cum.toFixed(0)} n${b.trades}`);
  }
  console.log(row.join(' -- '));
}
