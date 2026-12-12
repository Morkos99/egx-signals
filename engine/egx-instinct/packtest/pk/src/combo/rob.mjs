import { loadUniverse, tradesFor, simulate, metrics, benchmarkRow } from './measure.mjs';
const ctx = await loadUniverse();
const list=['bayes_int+smctl+trendmagic','ats+frama+obvfc','apex+smctl+trendmagic','ats+pac+volob','emax_50_200+pac+smc','dcmid+ltm','btm+scalp','smctl+trendmagic'];
const b1=benchmarkRow(ctx,[2017,2021]), b2=benchmarkRow(ctx,[2022,2026]);
console.log('index 2017-2021',b1.cum.toFixed(0),'2022-2026',b2.cum.toFixed(0));
for(const k of list){
  const keys=k.split('+');
  const tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
  for(const [name,opt] of [['5%cap',{liqCap:0.05}],['5%cap+1per',{liqCap:0.05,onePerTicker:true}]]){
    const s=simulate(ctx,tr,opt);
    const a=metrics(ctx,s,[2017,2021]), b=metrics(ctx,s,[2022,2026]);
    console.log(`${k} [${name}] 17-21 ${a.cum.toFixed(0)}% n=${a.trades} dd=${a.dd.toFixed(0)} | 22-26 ${b.cum.toFixed(0)}% n=${b.trades} dd=${b.dd.toFixed(0)} win=${b.winRate.toFixed(0)}`);
  }
}
