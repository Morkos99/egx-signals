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
const c = 'dcmid+emax_50_200+radarS+rtx';
const keys = c.split('+');
const tr = tradesFor(ctx, { keys, exitKeys: keys, rule: 'all', sigExit: true });
const W = [2024, 2026];
const variants = [
  ['base whole liq5', { eligSets: sets, liqCap: 0.05, wholeShares: true }],
  ['fractional', { eligSets: sets, liqCap: 0.05 }],
  ['no liq cap', { eligSets: sets, wholeShares: true }],
  ['no univ filter', { liqCap: 0.05, wholeShares: true }],
  ['fillMin 0.9', { eligSets: sets, liqCap: 0.05, wholeShares: true, fillMin: 0.9 }],
  ['fillMin 1.0', { eligSets: sets, liqCap: 0.05, wholeShares: true, fillMin: 1 }],
];
for (const [name, opt] of variants) {
  const sim = simulate(ctx, tr, opt);
  const m = metrics(ctx, sim, W);
  console.log(name, '| cum', m.cum.toFixed(1), 'n', m.trades, 'dd', m.dd.toFixed(1));
}
