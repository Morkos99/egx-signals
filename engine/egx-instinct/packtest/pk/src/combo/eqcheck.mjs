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
const g = ctx.dateIdx.get('2026-01-13');
console.log('equity', sim.eq[g].toFixed(2), 'invested', sim.inv[g].toFixed(2), 'cash', (sim.eq[g]-sim.inv[g]).toFixed(2));
console.log('--- exits on 2026-01-13 ---');
for (const t of sim.closed) if (t.closeDate === '2026-01-13') console.log(t.ticker, 'entry', t.entryDate, 'px', t.entryPx.toFixed(4), '->', t.exitPx.toFixed(4), 'outlay', t.outlay.toFixed(2), 'proceeds', t.proceeds.toFixed(2), 'pct', t.pct.toFixed(2));
console.log('--- open at end of 2026-01-13 (mark) ---');
for (const t of sim.closed) if (t.entryDate <= '2026-01-13' && t.closeDate > '2026-01-13') console.log(t.ticker, t.entryDate, 'outlay', t.outlay.toFixed(2), 'pct_to_1213', ((t.exitPx/t.entryPx-1)*100).toFixed(2));
