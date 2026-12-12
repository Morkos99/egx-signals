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
const keys = 'blackflag+dcmid+radarT+rtx'.split('+');
const tr = tradesFor(ctx, { keys, exitKeys: keys, rule: 'all', sigExit: true });
const sim = simulate(ctx, tr, { eligSets: sets, liqCap: 0.05 });
for (const d of ['2026-01-12','2026-01-13','2026-01-14','2026-01-21','2026-01-22']) {
  const g = ctx.dateIdx.get(d); if (g === undefined) { console.log(d, 'no session'); continue; }
  const eq = sim.eq[g], inv = sim.inv[g];
  console.log(d, 'equity', eq.toFixed(0), 'invested', inv.toFixed(0), 'cash', (eq-inv).toFixed(0), 'size10%', (eq*0.1).toFixed(0), 'openPositions', sim.closed.length ? '' : '');
}
