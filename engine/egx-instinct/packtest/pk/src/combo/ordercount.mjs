import fs from 'fs';
import { loadUniverse, tradesFor, simulate } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const G={G01:'dcmid+emax_50_200+radarS+rtx',G02:'blackflag+dcmid+radarT+rtx',G03:'dcmid+obvfc+rtx+volob',G04:'bayes_int+smctl+trendmagic',G05:'btm+scalp',G06:'ema73050200+rtx+smctl+trendmagic',G07:'ats+pac+volob',G08:'apex+smctl+trendmagic',G09:'ats+frama+obvfc',G10:'ats+bayes_int+blackflag+frama',G11:'lnl+mso',G11b:'lnl80+mso'};
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const A=ctx.cal.indexOf('2024-01-01'), B=ctx.G-1; const months=(B-A)/21;
console.log('months',months.toFixed(1));
for(const [g,str] of Object.entries(G)){
  const keys=str.split('+');
  const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,variant:12,trailIdx:5});
  const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});
  const n=sim.closed.filter(p=>p.entryDate>='2024-01-01').length;
  const per=n/months;
  console.log(g,'trades',n,'perMonth',per.toFixed(1),'orders',(per*2).toFixed(0),'cost@10k',((per*2)*(10+2)).toFixed(0));
}
