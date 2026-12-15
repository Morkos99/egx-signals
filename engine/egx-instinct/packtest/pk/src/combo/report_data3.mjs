// Full statistics + trade log for every strategy → report/trades.json
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const WORK = process.env.EGX_WORK || '/mnt/archil/buffy/work';
const ELIG = WORK + '/egx-instinct/elig3.csv';
const OUT = WORK + '/egx-instinct/report';
fs.mkdirSync(OUT,{recursive:true});
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const G={
 G01:['dcmid','emax_50_200','radarS','rtx'], G02:['blackflag','dcmid','radarT','rtx'],
 G03:['dcmid','obvfc','rtx','volob'], G04:['bayes_int','smctl','trendmagic'],
 G05:['btm','scalp'], G06:['ema73050200','rtx','smctl','trendmagic'],
 G07:['ats','pac','volob'], G08:['apex','smctl','trendmagic'],
 G09:['ats','frama','obvfc'], G10:['ats','bayes_int','blackflag','frama'],
 G11:['lnl','mso'], G11b:['lnl80','mso'],
};
const K={...G,G01k:G.G01,G06k:G.G06,G09k:G.G09,G10k:G.G10};
const ctx=await loadUniverse({floorEgp:0});
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const calIdx=new Map(ctx.cal.map((d,i)=>[d,i]));
const PER=[['2017-2018',2017,2018],['2019-2023',2019,2023],['2024-2026',2024,2026],['2017-2026',2017,2026]];
const med=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:+(((s[m-1]+s[m])/2).toFixed(1));};
const ARM=process.env.ARM||'h';
const BASE={eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2,start:100000,slots:10};
const SIM = ARM==='h' ? {...BASE, brake:{ma:200,need:5,buf:0.02}} : {...BASE, rank:'prof', slots:12};
const SUF = ARM==='h' ? ' حماية' : ' ترتيب';
const RULE = ARM==='h' ? 'الدخول: كل المفاتيح = 1 | الخروج: كل المفاتيح ≠ 1 أو وقف 25% | فرامل: EGX100 تحت متوسط 200 لمدة 5 جلسات' : 'الدخول: كل المفاتيح = 1 | الخروج: كل المفاتيح ≠ 1 أو وقف 25% | ترتيب بالمكسب المتوقع و12 مكان';
const out={}, CURVES={};
for(const g of Object.keys(K)){
  const keys=K[g], kMode=g.endsWith('k');
  const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,variant:kMode?7:16,rule:kMode?'any':'all',trailPct:0.25});
  const sim=simulate(ctx,tr,SIM);
  const periods={};
  for(const [label,a,b] of PER){
    const m=metrics(ctx,sim,[a,b]);
    const closed=sim.closed.filter(t=>(t.closeYear>=a&&t.closeYear<=b));
    const top3c=[...closed].sort((x,y)=>y.pct-x.pct).slice(0,3);
    const gone=new Set(top3c.map(x=>x.trade.si+':'+x.trade.e));
    const top3=top3c;
    const tr2=tr.filter(t=>!gone.has(t.si+':'+t.e));
    const sim2=simulate(ctx,tr2,SIM);
    const m2=metrics(ctx,sim2,[a,b]);
    periods[label]={cum:+m.cum.toFixed(1),dd:+m.dd.toFixed(1),trades:m.trades,winRate:+m.winRate.toFixed(1),
      meanPct:+m.meanPct.toFixed(2),bestPct:+m.bestPct.toFixed(2),worstPct:+m.worstPct.toFixed(2),
      geo:+m.geo.toFixed(1),exposure:+m.avgExposure.toFixed(0),lastEquity:Math.round(m.lastEquity),
      medianSessions:med(closed.map(t=>calIdx.get(t.closeDate)-calIdx.get(t.entryDate))),
      cumWithoutTop3:+m2.cum.toFixed(1), top3Pct: top3.map(t=>+t.pct.toFixed(1))};
  }
  const trades=sim.closed.map(t=>({ticker:t.ticker,entry:t.entryDate,exit:t.closeDate,entryPx:+t.entryPx.toFixed(3),
    exitPx:+t.exitPx.toFixed(3),shares:t.shares,outlay:Math.round(t.outlay),proceeds:Math.round(t.proceeds),
    pnl:Math.round(t.proceeds-t.outlay),pct:+t.pct.toFixed(2),
    sessions:calIdx.get(t.closeDate)-calIdx.get(t.entryDate),days:Math.round((Date.parse(t.closeDate)-Date.parse(t.entryDate))/86400000),open:t.open?1:0}));
  out[g+SUF]={base:g,arm:ARM,keys,rules:RULE,periods,trades};
  {const pts=[];for(let i=0;i<sim.G;i+=5){pts.push([sim.cal[i],Math.round(sim.eq[i])]);}if(pts.length&&pts[pts.length-1][0]!==sim.cal[sim.G-1])pts.push([sim.cal[sim.G-1],Math.round(sim.eq[sim.G-1])]);CURVES[g+SUF]=pts;}
  console.log(g,'done',trades.length);
}
fs.writeFileSync(`${OUT}/trades_${ARM}.json`,JSON.stringify(out));
fs.writeFileSync(`${OUT}/curves_${ARM}.json`,JSON.stringify(CURVES));
console.log('written trades_'+ARM);
