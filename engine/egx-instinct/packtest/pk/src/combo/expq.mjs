import fs from 'fs';
import { loadUniverse, tradesFor, simulate } from './measure.mjs';
const ctx = await loadUniverse();
const keys=['ats','bayes','blackflag','frama'];
const tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
const s=simulate(ctx,tr,{liqCap:0.05});
const rows=[['entry_date','exit_date','ticker','entry_price','exit_price','group']];
for(const p of s.closed){
  rows.push([ctx.cal[p.entryG], p.closeDate, ctx.stocks[p.si].t, p.entryPx.toFixed(4), p.exitPx.toFixed(4), 'ats+bayes+blackflag+frama']);
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/quad_ats_bayes_blackflag_frama.csv', rows.map(r=>r.join(',')).join('\n')+'\n');
console.log('trades',s.closed.length,'first',rows[1],'last',rows[rows.length-1]);
const yr={}; for(const p of s.closed){const y=p.closeYear; yr[y]=(yr[y]||0)+1;}
console.log(JSON.stringify(yr));
