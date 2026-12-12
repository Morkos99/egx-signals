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
const byT = new Map(ctx.stocks.map(s => [s.t, s]));
let sum = 0;
for (const t of sim.closed) if (t.entryDate <= '2026-01-13' && t.closeDate > '2026-01-13') {
  const st = byT.get(t.ticker); const i = ctx.dateIdx.get('2026-01-13') - st.off ?? null;
}
// compute mark using bars index via ctx.barIdx if available
const gi = (t) => { const st = byT.get(t.ticker); return st; };
for (const t of sim.closed) if (t.entryDate <= '2026-01-13' && t.closeDate > '2026-01-13') {
  const st = byT.get(t.ticker);
  const idx = ctx.cal.indexOf('2026-01-13');
  const bi = ctx.dateIdx ? null : null;
  // find bar index with date == 2026-01-13
  let k = -1; for (let i = 0; i < st.n; i++) if (ctx.cal[st.start + i] === '2026-01-13') { k = i; break; }
  const px = k >= 0 ? st.c[k] : st.c[st.n - 1];
  const val = t.shares * px;
  sum += val;
  console.log(t.ticker, 'shares', t.shares.toFixed(2), 'close1213', px.toFixed(4), 'value', val.toFixed(2), 'outlay', t.outlay.toFixed(2));
}
console.log('sum open values', sum.toFixed(2), 'cash', (sim.eq[g]-sim.inv[g]).toFixed(2), 'equity', (sum + sim.eq[g]-sim.inv[g]).toFixed(2));
