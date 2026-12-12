import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const sets = new Map();
for (const line of fs.readFileSync('/mnt/archil/buffy/work/egx-instinct/elig3.csv','utf8').trim().split('\n').slice(1)) {
  const p=line.trim().split(','); if(p[5]!=='TRUE') continue;
  if(!sets.has(p[0])) sets.set(p[0],new Set()); sets.get(p[0]).add(p[1]);
}
const ctx = await loadUniverse({ floor: false });
for (const st of ctx.stocks) { const bad=new Uint8Array(st.n); for(let i=0;i<st.n;i++){const b=st.bars[i]; if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4]) bad[i]=1;} st.bad=bad; }
const keys='apex+smctl+trendmagic'.split('+');
const tr = tradesFor(ctx,{keys,exitKeys:keys,rule:'all',sigExit:true});
const biocIdx = new Set(); ctx.stocks.forEach((s,i)=>{ if(s.t==='BIOC') biocIdx.add(i); });
console.log('BIOC stock idx', [...biocIdx], 'BIOC candidates', tr.filter(t=>biocIdx.has(t.si)).length);
const opts={eligSets:sets,liqCap:0.05,wholeShares:true};
for (const [n,lst] of [['withBIOC',tr],['noBIOC',tr.filter(t=>!biocIdx.has(t.si))]]) {
  const sim=simulate(ctx,lst,opts); const r={};
  for (const w of [[2017,2026],[2024,2026]]) { const m=metrics(ctx,sim,w); r['c'+w[0]]=+m.cum.toFixed(1); r['d'+w[0]]=+m.dd.toFixed(1); r['n'+w[0]]=m.trades; }
  let p=0,c=0; for(const t of (sim.closed||[])) if(biocIdx.has(t.si)){p+= (t.pnl||0); c++;}
  r.biocTrades=c; r.biocPnl=Math.round(p);
  console.log(n, JSON.stringify(r));
}
