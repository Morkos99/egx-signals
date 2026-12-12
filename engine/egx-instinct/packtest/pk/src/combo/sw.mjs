import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ctx = await loadUniverse();
const keys=fs.readFileSync('keys140.txt','utf8').trim().split('\n');
const A=+process.argv[2], B=+process.argv[3];
const out=[];
const run=(c)=>{const tr=tradesFor(ctx,{keys:c,exitKeys:c,rule:'all',sigExit:true});if(!tr.length)return null;const s=simulate(ctx,tr,{});const a=metrics(ctx,s,[2017,2022]),b=metrics(ctx,s,[2023,2026]);return [c.join('+'),a.cum.toFixed(1),a.trades,a.dd.toFixed(1),b.cum.toFixed(1),b.trades,b.dd.toFixed(1),b.winRate.toFixed(1)];};
for(let i=A;i<B;i++)for(let j=i+1;j<keys.length;j++){
  const r=run([keys[i],keys[j]].sort()); if(r) out.push(r.join(','));
}
fs.appendFileSync('pairs.csv', out.join('\n')+'\n');
console.log('rows', out.length);
