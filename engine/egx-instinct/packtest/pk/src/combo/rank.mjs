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
const G = [['G01','dcmid+emax_50_200+radarS+rtx'],['G02','blackflag+dcmid+radarT+rtx'],['G03','dcmid+obvfc+rtx+volob'],['G05','btm+scalp'],['G08','apex+smctl+trendmagic']];
const P=[[2019,2021],[2022,2023],[2024,2026]];
for (const [n,c] of G) {
  const keys = c.split('+');
  const tr = tradesFor(ctx, { keys, exitKeys: keys, rule: 'all', sigExit: true });
  const row = [];
  for (const r of ['alpha','mom','liq']) {
    const sim = simulate(ctx, tr, { eligSets: sets, liqCap: 0.05, wholeShares: true, rank: r });
    const p = P.map(w => metrics(ctx, sim, w)).map(m => m.cum.toFixed(1)).join('/');
    row.push(r + ' ' + p);
  }
  console.log(n, row.join('  |  '));
}
