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
const keys = 'apex+smctl+trendmagic'.split('+');
const tr = tradesFor(ctx, { keys, exitKeys: keys, rule: 'all', sigExit: true });
const want = [['OBRI','2025-11-23'],['INFI','2026-01-28'],['MPCI','2026-02-04'],['NARE','2026-02-25'],['AMII','2026-06-04'],['NCCW','2026-09-13'],['HRHO','2026-12-08']];
for (const [t,d] of want) {
  const sig = tr.filter(x => ctx.stocks[x.si].t === t).map(x => ctx.cal[x.e]);
  console.log(t, d, 'my signals(e):', sig.join(',') || 'none');
}
const sim = simulate(ctx, tr, { eligSets: sets, liqCap: 0.05, wholeShares: true });
const bl = sim.blocked.list.filter(x => want.some(([t,d]) => x.ticker===t && x.date===d));
console.log('blocked:', JSON.stringify(bl));
