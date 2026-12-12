// (A) ADV per name: mean daily traded value over the last 250 sessions before 2026-12-10.
// (B) median holding per group, in CALENDAR DAYS and in SESSIONS.
import fs from 'fs';
import { loadUniverse, tradesFor } from './measure.mjs';
const OUT='/mnt/archil/buffy/work/egx-instinct/inst5';
const KEY={G01:['dcmid','emax_50_200','radarS','rtx'],G02:['blackflag','dcmid','radarT','rtx'],G03:['dcmid','obvfc','rtx','volob'],G04:['bayes_int','smctl','trendmagic'],G05:['btm','scalp'],G06:['ema73050200','rtx','smctl','trendmagic'],G07:['ats','pac','volob'],G08:['apex','smctl','trendmagic'],G09:['ats','frama','obvfc'],G10:['ats','bayes_int','blackflag','frama'],G11:['lnl','mso']};
const ctx=await loadUniverse({floorEgp:0});
const cal=[...new Set(ctx.stocks.flatMap(s=>s.date))].sort();
const rows=[];
for(const st of ctx.stocks){
  const idx=[]; for(let i=0;i<st.n;i++) if(st.date[i]<'2026-12-10') idx.push(i);
  const use=idx.slice(-250);
  let sum=0,cnt=0;
  for(const i of use){ const v=st.c[i]*st.bars[i][5]; if(v>0){ sum+=v; cnt++; } }
  rows.push({t:st.t,sess:use.length,adv:cnt?Math.round(sum/cnt):''});
}
const num=r=>r.adv===''?-1:r.adv;
rows.sort((a,b)=>num(b)-num(a));
fs.writeFileSync(`${OUT}/adv_250sess.csv`,'ticker,sessions_in_window,adv_egp\n'+rows.map(r=>`${r.t},${r.sess},${r.adv}`).join('\n')+'\n');
const below=rows.filter(r=>r.adv!==''&&r.adv<250000).length;
console.log(`ADV: ${rows.length} names · under 250,000 EGP: ${below} · no trades: ${rows.filter(r=>r.adv==='').length}`);
console.log('top5',rows.slice(0,5).map(r=>r.t+':'+r.adv).join(' '));
const med=a=>{ if(!a.length) return null; const s=[...a].sort((x,y)=>x-y), m=s.length>>1; return s.length%2?s[m]:+(((s[m-1]+s[m])/2).toFixed(1)); };
const out=[];
const d2n=d=>Date.parse(d)/86400000;
for(const [g,keys] of Object.entries(KEY)){
  const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,variant:16,rule:'all',trailPct:0.25});
  const cd=tr.map(t=>d2n(ctx.stocks[t.si].date[t.x])-d2n(ctx.stocks[t.si].date[t.e]));
  const se=tr.map(t=>t.x-t.e);
  out.push({g,n:tr.length,cd:med(cd),se:med(se)});
  console.log(g.padEnd(4),String(tr.length).padStart(5),'cal-days',String(med(cd)).padStart(6),'sessions',med(se));
}
fs.writeFileSync(`${OUT}/hold_both.csv`,'group,trades,median_calendar_days,median_sessions\n'+out.map(r=>`${r.g},${r.n},${r.cd},${r.se}`).join('\n')+'\n');
