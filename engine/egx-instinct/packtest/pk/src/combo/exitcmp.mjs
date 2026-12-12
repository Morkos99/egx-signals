import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const G={G01:'dcmid+emax_50_200+radarS+rtx',G02:'blackflag+dcmid+radarT+rtx',G03:'dcmid+obvfc+rtx+volob',G04:'bayes_int+smctl+trendmagic',G05:'btm+scalp',G06:'ema73050200+rtx+smctl+trendmagic',G07:'ats+pac+volob',G08:'apex+smctl+trendmagic',G09:'ats+frama+obvfc',G10:'ats+basye_int',G11:'lnl+mso'};
delete G.G10; G.G10='ats+bayes_int+blackflag+frama';
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const W=[[2019,2023],[2024,2026],[2017,2018]];
const rows=[['group','variant','2019-23','2024-26','2017-18','dd1923','dd2426','n1923','n2426']];
for(const [g,str] of Object.entries(G)){
  const keys=str.split('+');
  const res={};
  for(const [lab,o] of [['keys_only',{variant:7}],['keys_or_trail25',{variant:12,trailIdx:5}]]){
    const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,...o});
    const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});
    const m=W.map(w=>metrics(ctx,sim,w));
    res[lab]=m;
  }
  for(const lab of Object.keys(res)){
    const m=res[lab];
    rows.push([g,lab,m[0].cum.toFixed(1),m[1].cum.toFixed(1),m[2].cum.toFixed(1),m[0].dd.toFixed(1),m[1].dd.toFixed(1),m[0].trades,m[1].trades]);
    console.log(g,lab.padEnd(15),`19-23 ${m[0].cum.toFixed(1)}% dd${m[0].dd.toFixed(0)} n${m[0].trades}`,`| 24-26 ${m[1].cum.toFixed(1)}% dd${m[1].dd.toFixed(0)} n${m[1].trades}`,`| 17-18 ${m[2].cum.toFixed(1)}%`);
  }
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/inst5/exitcmp.csv',rows.map(r=>r.join(',')).join('\n'));
