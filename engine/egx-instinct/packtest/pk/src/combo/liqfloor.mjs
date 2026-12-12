// Return per liquidity floor: filter the universe by 250-session ADV at 2024-01-01,
// then run each of the 11 groups. Prints names kept and cum/dd per window.
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const G={G01:'dcmid+emax_50_200+radarS+rtx',G02:'blackflag+dcmid+radarT+rtx',G03:'dcmid+obvfc+rtx+volob',G04:'bayes_int+smctl+trendmagic',G05:'btm+scalp',G06:'ema73050200+rtx+smctl+trendmagic',G07:'ats+pac+volob',G08:'apex+smctl+trendmagic',G09:'ats+frama+obvfc',G10:'ats+bayes_int+blackflag+frama',G11:'lnl+mso'};
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
// ADV16_250 at sample start 2024-01-01: mean of close*volume over the 250 bars before it
function advStart(st, startDate){
  let i=st.n-1; while(i>0 && st.date[i]>=startDate) i--;
  if(i<250) return null;
  let s=0; for(let k=i-249;k<=i;k++) s+=st.c[k]*st.bars[k][5];
  return s/250;
}
const start='2024-01-01';
const adv=new Map(); for(const st of ctx.stocks) adv.set(st.t, advStart(st,start));
const have=[...adv.values()].filter(v=>v!==null).length;
console.log('stocks',ctx.stocks.length,'with ADV at start',have);
const F=[0,100e3,250e3,500e3,1e6,2e6,5e6];
const W=[[2024,2026],[2019,2023]];
const out=[];
for(const f of F){
  const keep=new Set(); for(const [t,v] of adv) if(v===null ? f===0 : v>=f) keep.add(t);
  const stKeep=new Set(ctx.stocks.map((s,i)=>i).filter(i=>keep.has(ctx.stocks[i].t)));
  const row=[];
  for(const g of Object.keys(G)){
    const tr=tradesFor(ctx,{keys:G[g].split('+'),exitKeys:G[g].split('+'),limitUp:0.195,sigExit:true}).filter(t=>stKeep.has(t.si));
    const r=W.map(([a,b])=>{const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});const m=metrics(ctx,sim,[a,b]);return {cum:+m.cum.toFixed(0),dd:+m.dd.toFixed(0),n:m.trades};});
    row.push({g,res:r});
  }
  const m1=row.reduce((a,x)=>a+x.res[0].cum,0)/row.length, d1=row.reduce((a,x)=>a+x.res[0].dd,0)/row.length;
  const m2=row.reduce((a,x)=>a+x.res[1].cum,0)/row.length, d2=row.reduce((a,x)=>a+x.res[1].dd,0)/row.length;
  console.log(`floor ${(f/1000).toFixed(0)}k  names ${keep.size}  mean24-26 ${m1.toFixed(0)}% dd${d1.toFixed(0)}  mean19-23 ${m2.toFixed(0)}% dd${d2.toFixed(0)}`);
  out.push({floor:f,names:[...keep].sort(),mean:[m1,d1,m2,d2],row});
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/exit_sweep/liqfloor.json',JSON.stringify(out,null,1));
