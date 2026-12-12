import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ctx = await loadUniverse();
const list=fs.readFileSync('top.txt','utf8').trim().split('\n');
const rows=[];
for(const k of list){
  const keys=k.split('+');
  const tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
  const row={k};
  for(const cap of [0,0.05,0.10]){
    const s=simulate(ctx,tr,cap?{liqCap:cap}:{});
    const a=metrics(ctx,s,[2017,2022]),b=metrics(ctx,s,[2023,2026]);
    row['tr'+cap]=a.cum; row['te'+cap]=b.cum; row['n'+cap]=b.trades; row['dd'+cap]=b.dd;
  }
  rows.push(row);
  console.log(`${k}\n  noliq test ${row['te0'].toFixed(0)}% n=${row['n0']} | 5% ${row['te0.05'].toFixed(0)}% n=${row['n0.05']} | 10% ${row['te0.1'].toFixed(0)}% n=${row['n0.1']} dd=${row['dd0.05'].toFixed(0)}`);
}
