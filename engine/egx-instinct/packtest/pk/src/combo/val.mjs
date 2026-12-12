import { loadUniverse, tradesFor, simulate, metrics, benchmarkRow } from './measure.mjs';
const ctx = await loadUniverse();
const list=['blackflag+dcmid+radarT+rtx','ema73050200+rtx+smctl+trendmagic','dcmid+emax_50_200+radarS+rtx','ats+bayes+blackflag+frama','dcmid+obvfc+rtx+volob'];
console.log('index 17-22', benchmarkRow(ctx,[2017,2022]).cum.toFixed(0), '| 23-26', benchmarkRow(ctx,[2023,2026]).cum.toFixed(0));
for(const k of list){
  const keys=k.split('+');
  const tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
  const s=simulate(ctx,tr,{liqCap:0.05});
  const a=metrics(ctx,s,[2017,2022]), b=metrics(ctx,s,[2023,2026]);
  console.log(`${k} || 17-22 ${a.cum.toFixed(0)}% n=${a.trades} dd=${a.dd.toFixed(0)} | 23-26 ${b.cum.toFixed(0)}% n=${b.trades} dd=${b.dd.toFixed(0)} win=${b.winRate.toFixed(0)}`);
}
