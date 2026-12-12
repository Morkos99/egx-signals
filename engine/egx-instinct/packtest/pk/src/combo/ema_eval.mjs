// تجربة فلاتر EMA: سعر فوق إيما واحدة، أو تقاطع إيما سريعة/بطيئة. تقييم على مستوى الصفقة.
import fs from 'fs';
import { loadUniverse, tradesFor, TICK, SPEC } from './measure.mjs';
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
const byKey = new Map(); const groups=[...Object.keys(G),...Object.keys(KL)];
for (const g of groups) { let tr; if (G[g]) tr=tradesFor(ctx,{keys:G[g],exitKeys:G[g],limitUp:0.195,variant:16,rule:'all',trailPct:0.25}); else { const k=KL[g].split(','); tr=tradesFor(ctx,{keys:k,exitKeys:k,limitUp:0.195,variant:7,rule:'any',trailPct:0.25}); }
  for (const t of tr) { const key=t.si+':'+t.e; if(!byKey.has(key)) byKey.set(key,{g,t}); } }
const COST=0.20, rows=[];
for (const {g,t} of byKey.values()) { const st=ctx.stocks[t.si], e=t.e, x=t.x; if (!(st.c[e]>0)) continue;
  const gross=(TICK(st.c[x]*(1-SPEC.SLIP))/TICK(st.c[e]*(1+SPEC.SLIP))-1)*100;
  const gi=ctx.gIdx[t.si][e]; const date = gi>=0?ctx.cal[gi]:st.date[e];
  rows.push({ g, si:t.si, e, x, pct:gross-COST, year:+date.slice(0,4) }); }
// EMA series
const LENS=[5,8,10,13,20,21,30,34,50,60,75,100,150,200,250,300,400];
const emaCache = new Map();
function emas(si){ let m=emaCache.get(si); if(m) return m; const st=ctx.stocks[si]; m=new Map();
  for (const L of LENS){ const a=new Float64Array(st.n); const k=2/(L+1); a[0]=st.c[0]; for(let i=1;i<st.n;i++) a[i]=st.c[i]*k+a[i-1]*(1-k); m.set(L,a); }
  emaCache.set(si,m); return m; }
const single = LENS.map(L=>({ name:'above'+L, f:(st,e,m)=>st.c[e]>m.get(L)[e] }));
const pairs = [[5,20],[8,21],[10,20],[10,30],[10,50],[13,34],[20,50],[20,60],[20,100],[30,100],[50,100],[50,150],[50,200],[100,200],[20,200],[10,200]];
const cross = pairs.map(([f,s])=>({ name:'ema'+f+'>'+s, f:(st,e,m)=>m.get(f)[e]>m.get(s)[e] }));
const cfgs=[...single,...cross];
const stat=a=>{ const s=a.slice().sort((p,q)=>p-q); return { n:a.length, mean:a.reduce((p,q)=>p+q,0)/a.length, med:s.length?s[Math.floor(s.length/2)]:0, win:a.length?100*a.filter(v=>v>0).length/a.length:0, big:a.length?100*a.filter(v=>v>100).length/a.length:0 }; };
const train=rows.filter(r=>r.year<=2021), test=rows.filter(r=>r.year>=2022);
const bT=stat(train.map(r=>r.pct)), bS=stat(test.map(r=>r.pct));
console.log('base train n',bT.n,'mean',bT.mean.toFixed(1),'win',bT.win.toFixed(0),'big',bT.big.toFixed(1));
console.log('base test  n',bS.n,'mean',bS.mean.toFixed(1),'win',bS.win.toFixed(0),'big',bS.big.toFixed(1));
const out=[];
for (const c of cfgs) {
  const pass = r => { const st=ctx.stocks[r.si]; return c.f(st,r.e,emas(r.si)); };
  const tT=train.filter(pass), tS=test.filter(pass);
  const sT=stat(tT.map(r=>r.pct)), sS=stat(tS.map(r=>r.pct));
  out.push({ name:c.name, trN:sT.n, trMean:+sT.mean.toFixed(1), trWin:+sT.win.toFixed(0), trBig:+sT.big.toFixed(1), tsN:sS.n, tsMean:+sS.mean.toFixed(1), tsWin:+sS.win.toFixed(0), tsBig:+sS.big.toFixed(1), keep:+(100*tS.length/test.length).toFixed(0) });
}
out.sort((a,b)=>b.trMean-a.trMean);
console.log('\nname        train: n mean win big   | test: n mean win big keep');
for (const o of out) console.log(o.name.padEnd(12), String(o.trN).padStart(6), String(o.trMean).padStart(7), String(o.trWin).padStart(3), String(o.trBig).padStart(4), ' |', String(o.tsN).padStart(6), String(o.tsMean).padStart(7), String(o.tsWin).padStart(3), String(o.tsBig).padStart(4), String(o.keep).padStart(4)+'%');
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/ema_eval.json', JSON.stringify(out,null,1));
