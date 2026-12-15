// Paper sheet for the latched-key + 25% trailing-stop variant (variant 21, owner 11 Dec 2026).
import fs from 'fs';
import { loadUniverse, tradesFor, simulate } from './measure.mjs';
const WORK = process.env.EGX_WORK || '/mnt/archil/buffy/work';
const ELIG = WORK + '/egx-instinct/elig3.csv';
const WORK = process.env.EGX_WORK || '/mnt/archil/buffy/work';
const OUT = WORK + '/egx-instinct/live/paper';
fs.mkdirSync(OUT,{recursive:true});
const G={G01:'dcmid+emax_50_200+radarS+rtx',G02:'blackflag+dcmid+radarT+rtx',G03:'dcmid+obvfc+rtx+volob',G04:'bayes_int+smctl+trendmagic',G05:'btm+scalp',G06:'ema73050200+rtx+smctl+trendmagic',G07:'ats+pac+volob',G08:'apex+smctl+trendmagic',G09:'ats+frama+obvfc',G10:'ats+bayes_int+blackflag+frama',G11:'lnl+mso'};
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const last=ctx.cal[ctx.G-1];
const rows=[];
for(const [g,str] of Object.entries(G)){
  const keys=str.split('+');
  const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,variant:21,trailPct:0.25});
  const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});
  const held=sim.closed.filter(p=>p.open).map(p=>({ticker:p.ticker,entry:p.entryDate,px:+p.entryPx.toFixed(3)}));
  const ent=sim.closed.filter(p=>p.entryDate===last).map(p=>({ticker:p.ticker,px:+p.entryPx.toFixed(3),outlay:Math.round(p.outlay)}));
  rows.push({group:g,equity:Math.round(sim.eq[ctx.G-1]),open:held,entries:ent});
}
fs.writeFileSync(`${OUT}/latch_${last}.json`,JSON.stringify({asOf:last,engine:'latched keys OR 25% trail',rows},null,1));
const md=[`# نسخة التذكّر + وقف 25% — ${last}`,''];
for(const r of rows){md.push(`## ${r.group} — ${r.equity.toLocaleString()} جنيه`);md.push(`جديد: ${r.entries.length?r.entries.map(e=>`${e.ticker} @ ${e.px}`).join(' · '):'لا شيء'} · مراكز مفتوحة ${r.open.length}${r.open.length?': '+r.open.map(o=>o.ticker+'@'+o.px+' من '+o.entry).join(' · '):''}`);md.push('');}
fs.writeFileSync(`${OUT}/latch_${last}.md`,md.join('\n'));
console.log(md.join('\n'));
