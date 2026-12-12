import fs from 'fs';
import { loadUniverse, tradesFor, simulate } from './measure.mjs';
const ELIG = '/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets = new Map();
for (const line of fs.readFileSync(ELIG, 'utf8').trim().split('\n').slice(1)) {
  const p = line.trim().split(',');
  if (p[5] !== 'TRUE') continue;
  if (!sets.has(p[0])) sets.set(p[0], new Set());
  sets.get(p[0]).add(p[1]);
}
const ctx = await loadUniverse({ floor: false });
for (const st of ctx.stocks) {
  const bad = new Uint8Array(st.n);
  for (let i = 0; i < st.n; i++) { const b = st.bars[i]; if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1; }
  st.bad = bad;
}
const keys = 'blackflag+dcmid+radarT+rtx'.split('+');
const tr = tradesFor(ctx, { keys, exitKeys: keys, rule: 'all', sigExit: true });
const sim = simulate(ctx, tr, { eligSets: sets, liqCap: 0.05 });
const win = (t) => ctx.cal[t.entryG] >= '2026-01-01' && ctx.cal[t.entryG] <= '2026-02-01';
console.log('COMI signals:', JSON.stringify(tr.filter(t => t.ticker === 'COMI' && win(t)).map(t => ({ d: ctx.cal[t.entryG], blocked: t.blocked }))));
console.log('COMI blocked:', JSON.stringify(sim.blocked.list.filter(b => b.ticker === 'COMI' && b.date >= '2026-01-05' && b.date <= '2026-01-25')));
console.log('FWRY signals:', JSON.stringify(tr.filter(t => t.ticker === 'FWRY' && win(t)).map(t => ({ d: ctx.cal[t.entryG], blocked: t.blocked }))));
console.log('blocked 01-12..01-23:', JSON.stringify(sim.blocked.list.filter(b => b.date >= '2026-01-12' && b.date <= '2026-01-23')));
