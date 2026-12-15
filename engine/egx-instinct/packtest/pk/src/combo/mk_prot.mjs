import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics, SPEC } from './measure.mjs';
const G = {
  G01: ['dcmid','emax_50_200','radarS','rtx'], G02: ['blackflag','dcmid','radarT','rtx'],
  G03: ['dcmid','obvfc','rtx','volob'], G04: ['bayes_int','smctl','trendmagic'],
  G05: ['btm','scalp'], G06: ['ema73050200','rtx','smctl','trendmagic'],
  G07: ['ats','pac','volob'], G08: ['apex','smctl','trendmagic'],
  G09: ['ats','frama','obvfc'], G10: ['ats','bayes_int','blackflag','frama'],
  G11: ['lnl','mso'], G11b: ['lnl80','mso'],
};
const KL = { G01k:['dcmid','emax_50_200','radarS','rtx'], G06k:['ema73050200','rtx','smctl','trendmagic'], G09k:['ats','frama','obvfc'], G10k:['ats','bayes_int','blackflag','frama'] };
const ctx = await loadUniverse({ floorEgp: 0 });
for (const st of ctx.stocks) { const bad=new Uint8Array(st.n); for(let i=0;i<st.n;i++){const b=st.bars[i]; if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4]) bad[i]=1; if(st.bad[i]) bad[i]=1;} st.bad=bad; }
const base={rank:'alpha',slots:10,feePct:0.0018,feeFlat:2};
const PROT={...base, brake:{ma:200,need:5,buf:0.02}};
const WORK = process.env.EGX_WORK || '/mnt/archil/buffy/work';
const D = WORK + '/egx-dashboard/docs/tr/';
const gi=ctx.gIdx;
const out=[];
for (const g of [...Object.keys(G),...Object.keys(KL)]) {
  const keys=(G[g]||KL[g]).slice();
  const tr = G[g] ? tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,variant:16,rule:'all',trailPct:0.25})
                  : tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,variant:7,rule:'any',trailPct:0.25});
  for (const [suffix,opt] of [['_h',PROT]]) {
    const sim=simulate(ctx,tr.map(t=>({si:t.si,e:t.e,x:t.x})),opt);
    const rows=sim.closed.filter(t=>!t.open).map(t=>{
      const inv=t.entryPx*t.shares, grow=t.exitPx*t.shares;
      const pnl=t.proceeds-(inv+inv*0.0018+2);
      const eg=gi[t.si][t.e], xg=gi[t.si][gi[t.si][t.x]];
      return [ctx.stocks[t.si].t, sim.cal[t.entryG], sim.cal[t.exitG], +t.entryPx.toFixed(4), +t.exitPx.toFixed(4), t.shares, Math.round(inv), Math.round(grow), Math.round(pnl), +t.pct.toFixed(2), Math.max(0,xg-eg), 0];
    });
    const m=metrics(ctx,sim,[2017,2026]);
    fs.writeFileSync(D+g+suffix+'.json', JSON.stringify({n:g, r:+(m.cum/100).toFixed(3), k:+(m.dd/100).toFixed(3), t:rows}));
    out.push({g, mode:'prot', cum:+m.cum.toFixed(0), dd:+m.dd.toFixed(0), win:+m.winRate.toFixed(0), n:m.trades});
  }
  const p=out[out.length-1];
  console.log(g.padEnd(5),'محمية',String(p.cum).padStart(6),'dd'+String(p.dd).padStart(3),'w'+p.win,'صفقات',p.n);
}
fs.writeFileSync(WORK + '/egx-instinct/prot.json', JSON.stringify(out,null,1));
