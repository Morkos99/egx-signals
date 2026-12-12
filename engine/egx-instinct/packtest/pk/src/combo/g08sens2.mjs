// G08 sensitivity, corrected 2026-12-11 22:50.
// g08sens.mjs used sigExit:true, which is NOT the rule behind the published G08.
// report_data.mjs uses: tradesFor(...,{limitUp:0.195, variant:16, rule:'all', trailPct:0.25})
// and simulate() with fees 0.18% + 2 EGP, liqCap 5%, whole shares, 10 slots, 100k start.
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG = '/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets = new Map();
for (const line of fs.readFileSync(ELIG, 'utf8').trim().split('\n').slice(1)) {
  const p = line.trim().split(','); if (p[5] !== 'TRUE') continue;
  if (!sets.has(p[0])) sets.set(p[0], new Set()); sets.get(p[0]).add(p[1]);
}
const ctx = await loadUniverse({ floorEgp: 0 });
for (const st of ctx.stocks) { const bad = new Uint8Array(st.n); for (let i = 0; i < st.n; i++) { const b = st.bars[i]; if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1; } st.bad = bad; }
const keys = ['apex', 'smctl', 'trendmagic'];
const tr = tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, variant: 16, rule: 'all', trailPct: 0.25 });
console.log('candidate trades', tr.length);
const VAR = [
  { n: 'base(10,alpha)' },
  { n: 'slots7', o: { slots: 7 } },
  { n: 'slots12', o: { slots: 12 } },
  { n: 'noslot', o: { noSlots: true } },
  { n: 'rank_mom', o: { rank: 'mom' } },
  { n: 'rank_liq', o: { rank: 'liq' } },
  { n: 'rank_random', o: { rank: 'random' } },
  { n: 'rank_cheap', o: { rank: 'cheap' } },
];
const BASE = { eligSets: sets, liqCap: 0.05, wholeShares: true, feePct: 0.0018, feeFlat: 2, start: 100000, slots: 10 };
const res = [];
for (const v of VAR) {
  const sim = simulate(ctx, tr, Object.assign({}, BASE, v.o || {}));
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
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/g08sens2.json', JSON.stringify(res, null, 1));
console.log('written');
