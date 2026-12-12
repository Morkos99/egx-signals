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
const h = tr.filter(t => ctx.stocks[t.si].t === 'HRHO');
for (const t of h) console.log('signal', ctx.cal[t.e], '->', ctx.cal[t.x]);
const sim = simulate(ctx, tr, { eligSets: sets, liqCap: 0.05, wholeShares: true });
for (const t of sim.closed.filter(t => t.ticker === 'HRHO')) console.log('closed', t.entryDate, t.closeDate, t.entryPx, t.exitPx);
console.log('blocked', JSON.stringify(sim.blocked && { slots: sim.blocked.slots, cash: sim.blocked.cash, univ: sim.blocked.univ, total: sim.blocked.total }));
if (sim.blocked && sim.blocked.list) for (const x of sim.blocked.list) if (JSON.stringify(x).includes('HRHO')) console.log('blockedHRHO', JSON.stringify(x));
const g = ctx.dateIdx.get('2026-12-08');
if (g !== undefined) console.log('2026-12-08 eq', sim.eq[g].toFixed(0), 'inv', sim.inv[g].toFixed(0), 'cash', (sim.eq[g]-sim.inv[g]).toFixed(0), 'size10', (sim.eq[g]*0.1).toFixed(0));
