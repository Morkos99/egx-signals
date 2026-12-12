import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG = '/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets = new Map();
for (const line of fs.readFileSync(ELIG, 'utf8').trim().split('\n').slice(1)) {
  const p = line.trim().split(','); if (p[5] !== 'TRUE') continue;
  if (!sets.has(p[0])) sets.set(p[0], new Set()); sets.get(p[0]).add(p[1]);
}
const ctx = await loadUniverse({ floor: false });
for (const st of ctx.stocks) { const bad = new Uint8Array(st.n); for (let i = 0; i < st.n; i++) { const b = st.bars[i]; if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1; } st.bad = bad; }
const G = [['G01','dcmid+emax_50_200+radarS+rtx'],['G02','blackflag+dcmid+radarT+rtx'],['G03','dcmid+obvfc+rtx+volob'],['G04','bayes_int+smctl+trendmagic'],['G05','btm+scalp'],['G06','ema73050200+rtx+smctl+trendmagic'],['G07','ats+pac+volob'],['G08','apex+smctl+trendmagic'],['G09','ats+frama+obvfc'],['G10','ats+bayes_int+blackflag+frama'],['G11','arrsi+blackflag+cdst+cts+mso+scalp+scm+utlr+zlema+zlts']];
let b={e:0,n:0}, s={e:0,n:0}, bb={e:0,n:0}, ss={e:0,n:0};
for (const [gn,c] of G) {
  const keys=c.split('+'); const tr=tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
  const simB=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true});
  const simS=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,marketFilter:{ma:200,form:'slots',slotsBelow:7,warm:true}});
  const mB=metrics(ctx,simB,[2019,2023]), mS=metrics(ctx,simS,[2019,2023]);
  const mB2=metrics(ctx,simB,[2024,2026]), mS2=metrics(ctx,simS,[2024,2026]);
  b.e+=mB.avgExposure;b.n++; s.e+=mS.avgExposure;s.n++;
  bb.e+=mB2.avgExposure;bb.n++; ss.e+=mS2.avgExposure;ss.n++;
  console.log(gn,'2019-23 exp',mB.avgExposure.toFixed(0),'->',mS.avgExposure.toFixed(0),'| 2024-26',mB2.avgExposure.toFixed(0),'->',mS2.avgExposure.toFixed(0),'| cashavg blk', simS.blocked.slots);
}
console.log('AVG 2019-23 exp',(b.e/b.n).toFixed(0),'->',(s.e/s.n).toFixed(0),'| 2024-26',(bb.e/bb.n).toFixed(0),'->',(ss.e/ss.n).toFixed(0));
