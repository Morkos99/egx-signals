import fs from 'fs';
import { loadUniverse, tradesFor, simulate } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const OUT='/mnt/archil/buffy/work/egx-dashboard/docs/live';
fs.mkdirSync(OUT,{recursive:true});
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
const calIdx=new Map(ctx.cal.map((d,i)=>[d,i]));
const WHY={slot:'مفيش مركز فاضي',cash:'مفيش كاش',dup:'عنده مركز في السهم',same:'السهم عنده مركز مش رابح',market:'السوق تحت المتوسط',univ:'برة الكون',liq:'سيولة قليلة',brake:'حماية التراجع'};
const out={};
for(const g of Object.keys(K)){
  const keys=K[g],kMode=g.endsWith('k');
  const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,variant:kMode?7:16,rule:kMode?'any':'all',trailPct:0.25});
  const sim=simulate(ctx,tr,SIM);
  const sig=[];
  for(const t of sim.closed){
    sig.push([t.entryDate,t.ticker,1,'',t.entryPx,+t.pct.toFixed(2),t.closeDate]);
  }
  for(const b of sim.blocked.list){
    sig.push([b.date,b.ticker,0,b.why,null,null,null]);
  }
  sig.sort((a,b)=>a[0]<b[0]?1:a[0]>b[0]?-1:(a[1]<b[1]?-1:1));
  // equity curve: weekly sample of daily equity
  const eq=[]; let last=null;
  for(let i=0;i<sim.eq.length;i++){
    const d=sim.cal[i]; if(!d) continue;
    if(last===null||i%5===0||i===sim.eq.length-1){eq.push([d,Math.round(sim.eq[i])]);last=i;}
  }
  out[g+SUF]={n:g+SUF,why:WHY,sig,eq};
  console.log(g,'signals',sig.length,'eq',eq.length);
}
fs.writeFileSync(`${OUT}/signals_${ARM}.json`,JSON.stringify(out));
console.log('size',fs.statSync(`${OUT}/signals_${ARM}.json`).size);
