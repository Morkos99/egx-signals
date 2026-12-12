import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics, TICK, SPEC } from './measure.mjs';
const G = {
  G01: ['dcmid','emax_50_200','radarS','rtx'], G02: ['blackflag','dcmid','radarT','rtx'],
  G03: ['dcmid','obvfc','rtx','volob'], G04: ['bayes_int','smctl','trendmagic'],
  G05: ['btm','scalp'], G06: ['ema73050200','rtx','smctl','trendmagic'],
  G07: ['ats','pac','volob'], G08: ['apex','smctl','trendmagic'],
  G09: ['ats','frama','obvfc'], G10: ['ats','bayes_int','blackflag','frama'],
  G11: ['lnl','mso'], G11b: ['lnl80','mso'],
};
const KL = { G01k:'dcmid,emax_50_200,radarS,rtx', G06k:'ema73050200,rtx,smctl,trendmagic', G09k:'ats,frama,obvfc', G10k:'ats,bayes_int,blackflag,frama' };
const ctx = await loadUniverse({ floorEgp: 0 });
for (const st of ctx.stocks) { const bad=new Uint8Array(st.n); for(let i=0;i<st.n;i++){const b=st.bars[i]; if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4]) bad[i]=1; if(st.bad[i]) bad[i]=1;} st.bad=bad; }
const byGroup = new Map(); const groups=[...Object.keys(G),...Object.keys(KL)];
for (const g of groups) { let tr; if (G[g]) tr=tradesFor(ctx,{keys:G[g],exitKeys:G[g],limitUp:0.195,variant:16,rule:'all',trailPct:0.25}); else { const k=KL[g].split(','); tr=tradesFor(ctx,{keys:k,exitKeys:k,limitUp:0.195,variant:7,rule:'any',trailPct:0.25}); }
  byGroup.set(g, tr); }
const base={slots:10,feePct:0.0018,feeFlat:2,rank:'prof'};
const cfgs=[
  {n:'alpha10', o:{rank:'alpha'}},
  {n:'alphaBrake2', o:{rank:'alpha',brake:{ma:200,need:2,buf:0.02}}},
  {n:'alphaBrake3', o:{rank:'alpha',brake:{ma:200,need:3,buf:0.02}}},
  {n:'alphaBrake5', o:{rank:'alpha',brake:{ma:200,need:5,buf:0.02}}},
];
const topShare = sim => {
  const cs = sim.closed.filter(t=>!t.open).map(t=>{const cost=t.entryPx*t.shares; return {p: t.proceeds-cost, pct:t.pct};});
  const tot = cs.reduce((s,x)=>s+x.p,0);
  const top = cs.map(x=>x.p).sort((a,b)=>b-a).slice(0,10).reduce((s,x)=>s+x,0);
  return { share: tot>0? +(100*top/tot).toFixed(0) : null, best: +(Math.max(0,...cs.map(x=>x.pct))).toFixed(0) };
};
const res=[];
for (const g of groups) {
  const tr=byGroup.get(g); const row={g,cfg:[]};
  for (const c of cfgs) {
    const list=tr.map(t=>({si:t.si,e:t.e,x:t.x}));
    const sim=simulate(ctx,list,{...base,...c.o});
    const mAll=metrics(ctx,sim,[2017,2026]);
    const m1=metrics(ctx,sim,[2017,2021]);
    const m2=metrics(ctx,sim,[2022,2026]);
    const ts=topShare(sim);
    row.cfg.push({name:c.n, cum:+mAll.cum.toFixed(0), a:+m1.cum.toFixed(0), b:+m2.cum.toFixed(0), win:+mAll.winRate.toFixed(0), dd:+mAll.dd.toFixed(0), n:mAll.trades, top10:ts.share, best:ts.best});
  }
  res.push(row);
  console.log(g.padEnd(5), row.cfg.map(c=>`${c.name} ${String(c.cum).padStart(6)} (${String(c.a).padStart(5)}|${String(c.b).padStart(5)}) w${String(c.win).padStart(2)} dd${String(c.dd).padStart(2)} n${String(c.n).padStart(4)} t10 ${String(c.top10).padStart(3)}%`).join(' | '));
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/mkt4.json', JSON.stringify(res,null,1));
const avg = k => +(res.reduce((s,r)=>s+r.cfg.find(c=>c.name===k).cum,0)/res.length).toFixed(0);
const med = k => { const v=res.map(r=>r.cfg.find(c=>c.name===k).cum).sort((a,b)=>a-b); return v[8]; };
console.log('\nMEAN', cfgs.map(c=>c.n+' '+avg(c.n)).join(' | '));
console.log('MEDIAN', cfgs.map(c=>c.n+' '+med(c.n)).join(' | '));
