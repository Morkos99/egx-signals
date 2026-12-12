// Prior-only liquidity floor: names surviving at each threshold, plus trade count and return
// for the 11 groups with a strictly prior ADV cap (entry session excluded) — same as 2026-12-07.
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const G={G01:'dcmid+emax_50_200+radarS+rtx',G02:'blackflag+dcmid+radarT+rtx',G03:'dcmid+obvfc+rtx+volob',G04:'bayes_int+smctl+trendmagic',G05:'btm+scalp',G06:'ema73050200+rtx+smctl+trendmagic',G07:'ats+pac+volob',G08:'apex+smctl+trendmagic',G09:'ats+frama+obvfc',G10:'ats+bayes_int+blackflag+frama',G11:'lnl+mso'};
const TH=(process.argv[2]||'0,100000,250000').split(',').map(Number);
const out=[['threshold','names','group','ret','trades','dd']];
for(const t of TH){
  const ctx=await loadUniverse({floorPrior:true, floorEgp:t});
  for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
  const N=ctx.stocks.length;
  let tot=0, totN=0;
  for(const [g,str] of Object.entries(G)){
    const keys=str.split('+');
    const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,variant:12,trailIdx:5});
    const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2,advPrior:true});
    const m=metrics(ctx,sim,[2017,2026]);
    out.push([t,N,g,m.cum.toFixed(1),m.trades,m.dd.toFixed(1)]);
    tot+=m.cum; totN+=m.trades;
  }
  console.log(`threshold ${t}: names ${N} meanRet ${(tot/11).toFixed(1)}% meanTrades ${(totN/11).toFixed(0)}`);
}
fs.writeFileSync(`/mnt/archil/buffy/work/egx-instinct/inst5/liqprior_${TH[0]}.csv`, out.map(r=>r.join(',')).join('\n'));
console.log('written', TH.join(','));
