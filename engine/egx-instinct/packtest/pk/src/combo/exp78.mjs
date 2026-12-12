import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG = '/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets = new Map();
for (const line of fs.readFileSync(ELIG, 'utf8').trim().split('\n').slice(1)) {
  const p = line.trim().split(','); if (p[5] !== 'TRUE') continue;
  if (!sets.has(p[0])) sets.set(p[0], new Set()); sets.get(p[0]).add(p[1]);
}
const ctx = await loadUniverse({ floor: false });
for (const st of ctx.stocks) { const bad = new Uint8Array(st.n); for (let i = 0; i < st.n; i++) { const b = st.bars[i]; if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1; } st.bad = bad; }
const G = [['G07','ats+pac+volob'],['G08','apex+smctl+trendmagic']];
for (const [n,c] of G) {
  const keys = c.split('+');
  const tr = tradesFor(ctx, { keys, exitKeys: keys, rule: 'all', sigExit: true });
  const sim = simulate(ctx, tr, { eligSets: sets, liqCap: 0.05, wholeShares: true });
  const rows = sim.closed.filter(t => t.closeYear >= 2024).map(t => {
    const st = ctx.stocks[t.si];
    const d1 = ctx.cal[t.entryG]; const d2 = (t.exitG != null ? ctx.cal[t.exitG] : ctx.cal[ctx.cal.length-1]);
    return [n, st.t, d1, d2, t.pct.toFixed(2), t.open ? 'OPEN' : ''].join(',');
  });
  fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/mine_'+n+'_2426.csv', 'group,ticker,entry,exit,pct,open\n'+rows.join('\n')+'\n');
  console.log(n, rows.length);
}
