// two exits, whichever comes first: entry-signal OR apex-flip. Also apex-only.
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const OUT='/mnt/archil/buffy/work/egx-instinct/exit_sweep';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const G={G01:'dcmid+emax_50_200+radarS+rtx',G02:'blackflag+dcmid+radarT+rtx',G03:'dcmid+obvfc+rtx+volob',G04:'bayes_int+smctl+trendmagic',G05:'btm+scalp',G06:'ema73050200+rtx+smctl+trendmagic',G07:'ats+pac+volob',G08:'apex+smctl+trendmagic',G09:'ats+frama+obvfc',G10:'ats+bayes_int+blackflag+frama',G11:'lnl+mso'};
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const W=[[2019,2023],[2024,2026],[2017,2018]];
function score(tr){return W.map(([a,b])=>{const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});const m=metrics(ctx,sim,[a,b]);
  // concentration: biggest trade pnl share
  const pnls=sim.closed.map(t=>(t.proceeds||0)-(t.outlay||0)).sort((x,y)=>y-x);
  const tot=pnls.reduce((a,b)=>a+b,0);
  return {cum:+m.cum.toFixed(0),dd:+m.dd.toFixed(0),n:m.trades,top3:tot>0?+((pnls.slice(0,3).reduce((a,b)=>a+b,0)/tot)*100).toFixed(0):null};});}
const res={};
for(const g of Object.keys(G)){
  const keys=G[g].split('+');
  const base=score(tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,sigExit:true}));
  const apex=score(tradesFor(ctx,{keys,exitKeys:['apex'],variant:7,rule:'all',limitUp:0.195}));
  const both=score(tradesFor(ctx,{keys,exitKeys:['apex'],variant:18,limitUp:0.195}));
  res[g]={base,apex,both};
  const f=(r)=>r.map(x=>`${x.cum}%/${x.dd}% n${x.n}`).join(' · ');
  console.log(`\n${g}`);
  console.log('  signal only :',f(base));
  console.log('  apex only   :',f(apex));
  console.log('  away first  :',f(both));
}
fs.writeFileSync(`${OUT}/both_${Date.now()}.json`,JSON.stringify(res,null,1));
