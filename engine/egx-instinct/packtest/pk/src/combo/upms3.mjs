import fs from 'fs';
import { loadUniverse, tradesFor, simulate } from './measure.mjs';
const ELIG = '/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets = new Map();
for (const line of fs.readFileSync(ELIG, 'utf8').trim().split('\n').slice(1)) {
  const p = line.trim().split(','); if (p[5] !== 'TRUE') continue;
  if (!sets.has(p[0])) sets.set(p[0], new Set()); sets.get(p[0]).add(p[1]);
}
const ctx = await loadUniverse({ floor: false });
for (const st of ctx.stocks) { const bad = new Uint8Array(st.n); for (let i = 0; i < st.n; i++) { const b = st.bars[i]; if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1; } st.bad = bad; }
const keys='ats+pac+volob'.split('+');
function run(c,label){
  const tr = tradesFor(c,{keys,exitKeys:keys,rule:'all',sigExit:true});
  const sim = simulate(c,tr,{eligSets:sets,liqCap:0.05,wholeShares:true});
  const idx = d => c.dateIdx.get(d);
  for (const d of ['2023-12-28','2024-06-30','2024-12-31','2025-06-30','2025-12-31','2026-06-30','2026-12-07']) {
    const g = idx(d); if (g===undefined) { console.log(label,d,'no session'); continue; }
    console.log(label, d, 'eq', sim.eq[g].toFixed(0), 'inv', sim.inv[g].toFixed(0), 'cash', (sim.eq[g]-sim.inv[g]).toFixed(0));
  }
  const byYear = {};
  for (const t of sim.closed) { const y=t.entryYear; if (y<2024) continue; byYear[y]=byYear[y]||{n:0}; byYear[y].n++; }
  console.log(label,'trades/yr',JSON.stringify(byYear));
  const top = sim.closed.filter(t=>t.entryYear>=2024).sort((a,b)=>b.pct-a.pct).slice(0,3);
  console.log(label,'top',top.map(t=>`${t.ticker} ${t.entryDate} ${t.pct.toFixed(0)}% outlay ${t.outlay.toFixed(0)} sh ${t.shares.toFixed(0)}`).join(' | '));
}
run(ctx,'BASE');
const c2 = {...ctx, stocks: ctx.stocks.filter(s=>s.t!=='UPMS')};
run(c2,'NOUPMS');
