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
const keys = 'apex+smctl+trendmagic'.split('+');
const tr = tradesFor(ctx, { keys, exitKeys: keys, rule: 'all', sigExit: true });
console.log('raw candidate trades', tr.length);
const VAR = [
  { n: 'base(10,alpha)' },
  { n: 'slots12', o: { slots: 12 } },
  { n: 'slots20', o: { slots: 20 } },
  { n: 'noslot', o: { noSlots: true } },
  { n: 'rank_mom', o: { rank: 'mom' } },
  { n: 'rank_liq', o: { rank: 'liq' } },
  { n: 'rank_random', o: { rank: 'random' } },
  { n: 'rank_cheap', o: { rank: 'cheap' } },
];
const res = [];
for (const v of VAR) {
  const sim = simulate(ctx, tr, Object.assign({ eligSets: sets, liqCap: 0.05, wholeShares: true }, v.o || {}));
  const r = {};
  for (const w of [[2017, 2026], [2024, 2026]]) {
    const m = metrics(ctx, sim, w);
    r['c' + w[0]] = +m.cum.toFixed(1); r['d' + w[0]] = +m.dd.toFixed(1); r['n' + w[0]] = m.trades;
  }
  let hasBIOC = false;
  for (const t of (sim.closed || [])) if (ctx.stocks[t.si].t === 'BIOC') hasBIOC = true;
  r.BIOC = hasBIOC;
  r.blockedSlots = sim.blocked ? sim.blocked.slots : null;
  res.push({ v: v.n, ...r });
  console.log(v.n, JSON.stringify(r));
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/g08sens.json', JSON.stringify(res, null, 1));
