import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const G={G01:['dcmid','emax_50_200','radarS','rtx'],G02:['blackflag','dcmid','radarT','rtx'],G03:['dcmid','obvfc','rtx','volob'],G04:['bayes_int','smctl','trendmagic'],G05:['btm','scalp'],G06:['ema73050200','rtx','smctl','trendmagic'],G07:['ats','pac','volob'],G08:['apex','smctl','trendmagic'],G09:['ats','frama','obvfc'],G10:['ats','bayes_int','blackflag','frama'],G11:['lnl','mso']};
const ctx=await loadUniverse({floorEgp:0});
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const SIM={eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2,start:100000,slots:10};
const W=[[2019,2023],[2024,2026],[2017,2026]];
const MODES={A:{variant:7,rule:'any'},C:{variant:16,rule:'all',trailPct:0.25}};
const res=[];
for(const g of Object.keys(G)){
  const row={g};
  for(const [m,opt] of Object.entries(MODES)){
    const tr=tradesFor(ctx,{keys:G[g],exitKeys:G[g],limitUp:0.195,...opt});
    const sim=simulate(ctx,tr,SIM);
    row[m]=W.map(([a,b])=>{const x=metrics(ctx,sim,[a,b]);return `${x.cum.toFixed(0)}%/${x.dd.toFixed(0)}%/${x.trades}`;});
  }
  res.push(row);
  console.log(g.padEnd(4),'A:',row.A.join(' | '),'  C:',row.C.join(' | '));
}
const sum=m=>res.map(r=>W.map((_,i)=>parseFloat(r[m][i].split('%')[0])));
for(const m of ['A','C']){const arr=sum(m);console.log(m,'avg',W.map((_,i)=>(arr.reduce((s,x)=>s+x[i],0)/arr.length).toFixed(1)));}
