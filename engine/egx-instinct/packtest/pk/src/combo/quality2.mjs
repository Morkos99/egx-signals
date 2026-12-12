// الجزء التاني: عتبات فرز مختلفة + فلتر بسيط (زخم يوم الدخول + حجم + قرب القمة) على 2022-2026.
import fs from 'fs';
const q = JSON.parse(fs.readFileSync('/mnt/archil/buffy/work/egx-instinct/quality.json', 'utf8'));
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
for (const st of ctx.stocks) { const bad = new Uint8Array(st.n); for (let i=0;i<st.n;i++){ const b=st.bars[i]; if (b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4]) bad[i]=1; if (st.bad[i]) bad[i]=1; } st.bad = bad; }
const egxDate = ctx.egx.map(r=>r[0]), egxVal = ctx.egx.map(r=>r[1]);
const sma = {}; for (let i=199;i<egxDate.length;i++){ let s=0; for(let j=i-199;j<=i;j++) s+=egxVal[j]; sma[egxDate[i]]=s/200; }
const egxAt = d => { let lo=0,hi=egxDate.length-1,b=-1; while(lo<=hi){const m=(lo+hi)>>1; if(egxDate[m]<=d){b=m;lo=m+1;}else hi=m-1;} return b; };
const use = q.use, mu = q.mu, sd = q.sd, coef = q.coef.map(c=>c.b), intercept = q.intercept;
const scoreRow = r => { let s = intercept; for (let i=0;i<use.length;i++) s += coef[i]*(r[use[i]]-mu[use[i]])/sd[use[i]]; return s; };
function feats(si,e){ const st=ctx.stocks[si]; if(e<200||!(st.c[e]>0)) return null; const c=st.c[e]; const val=i=>st.c[i]*st.bars[i][5];
  let v20=0; for(let j=e-19;j<=e;j++) v20+=val(j); let hi=0; for(let j=e-199;j<=e;j++) if(st.c[j]>hi) hi=st.c[j];
  let tr1=0; for(let j=e-60;j<=e;j++) tr1+=Math.max(0,Math.max(st.bars[j][2]-st.bars[j][3],Math.abs(st.bars[j][2]-st.bars[j-1][4])));
  let lb=-9999; for(let j=e-60;j<=e;j++) if(st.c[j]/st.c[j-1]-1>=0.19) lb=j;
  const gi=egxAt(st.date[e]); const sm=sma[egxDate[gi]]; const prev=gi-20>=0?egxVal[gi-20]:undefined;
  return { px:c, m5:(c/st.c[e-5]-1)*100, m20:(c/st.c[e-20]-1)*100, m60:(c/st.c[e-60]-1)*100, volx:val(e)/(v20/20||1), fromHigh:(c/hi-1)*100, atr:tr1/61/c*100, advK:v20/20/1000, bigAgo:e-lb, egxAbove:sm?(egxVal[gi]/sm-1)*100:0, egxM20:prev?(egxVal[gi]/prev-1)*100:0, rBar:(c/st.c[e-1]-1)*100, gap:(st.bars[e][1]/st.c[e-1]-1)*100 }; }
const byKey = new Map(); const groups = [...Object.keys(G), ...Object.keys(KL)];
for (const g of groups) { let tr; if (G[g]) tr = tradesFor(ctx,{keys:G[g],exitKeys:G[g],limitUp:0.195,variant:16,rule:'all',trailPct:0.25}); else { const k=KL[g].split(','); tr = tradesFor(ctx,{keys:k,exitKeys:k,limitUp:0.195,variant:7,rule:'any',trailPct:0.25}); }
  for (const t of tr) { const key=t.si+':'+t.e; if(!byKey.has(key)) byKey.set(key,{g,t}); } }
const COST=0.20, rows=[];
for (const {g,t} of byKey.values()) { const st=ctx.stocks[t.si], e=t.e, x=t.x; const f=feats(t.si,e); if(!f) continue;
  const gross=(TICK(st.c[x]*(1-SPEC.SLIP))/TICK(st.c[e]*(1+SPEC.SLIP))-1)*100;
  const date = ctx.gIdx[t.si][e]>=0?ctx.cal[ctx.gIdx[t.si][e]]:st.date[e];
  rows.push({...f, nG:2, g, pct:gross-COST, si:t.si, e, x, year:+date.slice(0,4), date}); }
for (const r of rows) r.q = scoreRow(r);
const test = rows.filter(r=>r.year>=2022), train = rows.filter(r=>r.year<=2021);
const qs = train.map(r=>r.q).sort((a,b)=>a-b);
const thrAt = pct => qs[Math.min(qs.length-1, Math.floor(qs.length*pct))];
const opts = { slots:10, feePct:0.0018, feeFlat:2, rank:'prof' };
const cuts = [0,0.2,0.4,0.6,0.8];
const res = [];
console.log('cut  ' + cuts.map(c=>String(c*100)+'%').join('   '));
for (const g of groups) {
  const t = test.filter(r=>r.g===g);
  const line = [];
  for (const c of cuts) {
    const th = c===0 ? -1e9 : thrAt(c);
    const list = t.filter(r=>r.q>=th).map(r=>({si:r.si,e:r.e,x:r.x}));
    const m = metrics(ctx, simulate(ctx, list, opts), [2022,2026]);
    line.push({ cut:c, cum:+m.cum.toFixed(0), win:+m.winRate.toFixed(0), n:m.trades, dd:+m.dd.toFixed(0) });
  }
  res.push({ g, line });
  console.log(g.padEnd(5), line.map(x=>String(x.cum).padStart(6)+'/'+String(x.n).padStart(3)).join(' '));
}
console.log('\n== simple rule out-of-sample: rBar>0 & volx>=1.2 & fromHigh>-10 ==');
const simple = r => r.rBar>0 && r.volx>=1.2 && r.fromHigh>-10;
const sres = [];
for (const g of groups) {
  const t = test.filter(r=>r.g===g);
  const a = metrics(ctx, simulate(ctx, t.map(r=>({si:r.si,e:r.e,x:r.x})), opts), [2022,2026]);
  const b = metrics(ctx, simulate(ctx, t.filter(simple).map(r=>({si:r.si,e:r.e,x:r.x})), opts), [2022,2026]);
  const keep = t.filter(simple).length / (t.length||1);
  sres.push({ g, base:+a.cum.toFixed(0), filt:+b.cum.toFixed(0), n:b.trades, keep:+(keep*100).toFixed(0), winA:+a.winRate.toFixed(0), winB:+b.winRate.toFixed(0) });
  console.log(g.padEnd(5), 'base', String(a.cum.toFixed(0)).padStart(6), '-> rule', String(b.cum.toFixed(0)).padStart(6), 'n', String(b.trades).padStart(3), 'kept', String(sres[sres.length-1].keep).padStart(3)+'%', 'win', a.winRate.toFixed(0),'->',b.winRate.toFixed(0));
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/quality2.json', JSON.stringify({ res, sres }, null, 1));
