import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ctx = await loadUniverse();
const keys=fs.readFileSync('short22.txt','utf8').trim().split('\n');
const A=+process.argv[2], B=+process.argv[3];
const out=[];
for(let i=A;i<B;i++)for(let j=i+1;j<keys.length;j++)for(let k=j+1;k<keys.length;k++)for(let l=k+1;l<keys.length;l++){
  const c=[keys[i],keys[j],keys[k],keys[l]].sort();
  const tr=tradesFor(ctx,{keys:c,exitKeys:c,rule:'all',sigExit:true});
  if(!tr.length) continue;
  const s=simulate(ctx,tr,{liqCap:0.05});
  const a=metrics(ctx,s,[2017,2021]),b=metrics(ctx,s,[2022,2026]);
  if(a.trades<20||b.trades<20) continue;
  out.push([c.join('+'),a.cum.toFixed(1),a.trades,a.dd.toFixed(1),b.cum.toFixed(1),b.trades,b.dd.toFixed(1),b.winRate.toFixed(1)].join(','));
}
fs.appendFileSync('quad.csv', out.join('\n')+'\n');
console.log('rows',out.length);
