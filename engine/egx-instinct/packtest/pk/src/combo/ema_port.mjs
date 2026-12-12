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
const KL = { G01:'dcmid,emax_50_200,radarS,rtx', G06:'ema73050200,rtx,smctl,trendmagic', G09:'ats,frama,obvfc', G10:'ats,bayes_int,blackflag,frama' };
const ctx = await loadUniverse({ floorEgp: 0 });
for (const st of ctx.stocks) { const bad=new Uint8Array(st.n); for(let i=0;i<st.n;i++){const b=st.bars[i]; if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4]) bad[i]=1; if(st.bad[i]) bad[i]=1;} st.bad=bad; }
const byGroup = new Map(); const groups=[...Object.keys(G),...Object.keys(KL)];
for (const g of groups) { let tr; if (G[g]) tr=tradesFor(ctx,{keys:G[g],exitKeys:G[g],limitUp:0.195,variant:16,rule:'all',trailPct:0.25}); else { const k=KL[g].split(','); tr=tradesFor(ctx,{keys:k,exitKeys:k,limitUp:0.195,variant:7,rule:'any',trailPct:0.25}); }
  byGroup.set(g, tr); }
const LENS=[50,100,200];
const emaCache=new Map();
function ema(si,L){ const key=si+':'+L; let a=emaCache.get(key); if(a) return a; const st=ctx.stocks[si]; a=new Float64Array(st.n); const k=2/(L+1); a[0]=st.c[0]; for(let i=1;i<st.n;i++) a[i]=st.c[i]*k+a[i-1]*(1-k); emaCache.set(key,a); return a; }
const cfgs = [ {n:'ema50>100', f:(si,e)=>ema(si,50)[e]>ema(si,100)[e]}, {n:'ema100>200', f:(si,e)=>ema(si,100)[e]>ema(si,200)[e]}, {n:'above200', f:(si,e)=>ctx.stocks[si].c[e]>ema(si,200)[e]} ];
const opts={slots:10,feePct:0.0018,feeFlat:2,rank:'prof'};
const res=[];
for (const g of groups) {
  const tr=byGroup.get(g);
  const base=metrics(ctx, simulate(ctx, tr.map(t=>({si:t.si,e:t.e,x:t.x})), opts), [2022,2026]);
  const row={ g, base:{cum:+base.cum.toFixed(0),win:+base.winRate.toFixed(0),n:base.trades,dd:+base.dd.toFixed(0)}, cfg:[] };
  for (const c of cfgs) {
    const list=tr.filter(t=>c.f(t.si,t.e)).map(t=>({si:t.si,e:t.e,x:t.x}));
    const m=metrics(ctx, simulate(ctx, list, opts), [2022,2026]);
    row.cfg.push({ n:c.n, cum:+m.cum.toFixed(0), win:+m.winRate.toFixed(0), trades:m.trades, dd:+m.dd.toFixed(0) });
  }
  res.push(row);
  console.log(g.padEnd(5),'base',String(row.base.cum).padStart(6),'|',row.cfg.map(c=>c.n+' '+String(c.cum).padStart(6)+' (n'+c.trades+', w'+c.win+')').join('  '));
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/ema_port.json', JSON.stringify(res,null,1));
