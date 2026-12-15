import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const WORK = process.env.EGX_WORK || '/mnt/archil/buffy/work';
const ELIG = WORK + '/egx-instinct/elig3.csv';
const OUT = WORK + '/egx-instinct/report/yearly_'+ (process.env.ARM||'h') +'.json';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const G={G01:['dcmid','emax_50_200','radarS','rtx'],G02:['blackflag','dcmid','radarT','rtx'],G03:['dcmid','obvfc','rtx','volob'],G04:['bayes_int','smctl','trendmagic'],G05:['btm','scalp'],G06:['ema73050200','rtx','smctl','trendmagic'],G07:['ats','pac','volob'],G08:['apex','smctl','trendmagic'],G09:['ats','frama','obvfc'],G10:['ats','bayes_int','blackflag','frama'],G11:['lnl','mso'],G11b:['lnl80','mso']};
const K={...G,G01k:G.G01,G06k:G.G06,G09k:G.G09,G10k:G.G10};
const ctx=await loadUniverse({floorEgp:0});
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const ARM=process.env.ARM||'h';
const B={eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2,start:100000,slots:10};
const SIM=ARM==='h'?{...B,brake:{ma:200,need:5,buf:0.02}}:{...B,rank:'prof',slots:12};
const SUF=ARM==='h'?' حماية':' ترتيب';
const out=[];
for(const g of Object.keys(K)){
  const keys=K[g],kMode=g.endsWith('k');
  const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,variant:kMode?7:16,rule:kMode?'any':'all',trailPct:0.25});
  const sim=simulate(ctx,tr,SIM);
  const full=metrics(ctx,sim,[2017,2026]);
  const years=[];
  for(const p of full.perYear){
    const m=metrics(ctx,sim,[p.year,p.year]);
    const closed=sim.closed.filter(t=>t.closeYear===p.year);
    const wins=closed.filter(t=>t.pct>0).length;
    years.push({y:p.year,ret:+p.ret.toFixed(1),eq:Math.round(p.closing),open:Math.round(p.opening),
      n:closed.length,win:closed.length?+(100*wins/closed.length).toFixed(1):0,dd:+m.dd.toFixed(1),
      best:closed.length?+Math.max(...closed.map(t=>t.pct)).toFixed(1):0,
      worst:closed.length?+Math.min(...closed.map(t=>t.pct)).toFixed(1):0});
  }
  out.push({n:g+SUF,years});
  console.log(g,'done',years.length);
}
fs.writeFileSync(OUT,JSON.stringify(out));
console.log('written',OUT);
