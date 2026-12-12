// Slot / ranking sensitivity for every group, on the exact rule the published numbers use.
// usage: node sens_all.mjs G01,G02 [outfile]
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
const G = {
 G01:['dcmid','emax_50_200','radarS','rtx'], G02:['blackflag','dcmid','radarT','rtx'],
 G03:['dcmid','obvfc','rtx','volob'], G04:['bayes_int','smctl','trendmagic'],
 G05:['btm','scalp'], G06:['ema73050200','rtx','smctl','trendmagic'],
 G07:['ats','pac','volob'], G08:['apex','smctl','trendmagic'],
 G09:['ats','frama','obvfc'], G10:['ats','bayes_int','blackflag','frama'],
 G11:['lnl','mso'], G11b:['lnl80','mso'],
};
const K={...G,G01k:G.G01,G06k:G.G06,G09k:G.G09,G10k:G.G10};
const VAR = [
  { n: 'base' },
  { n: 'mom', o: { rank: 'mom' } },
  { n: 'liq', o: { rank: 'liq' } },
  { n: 'random', o: { rank: 'random' } },
  { n: 'cheap', o: { rank: 'cheap' } },
  { n: 'slots7', o: { slots: 7 } },
  { n: 'slots12', o: { slots: 12 } },
  { n: 'noslot', o: { noSlots: true } },
];
const BASE = { eligSets: sets, liqCap: 0.05, wholeShares: true, feePct: 0.0018, feeFlat: 2, start: 100000, slots: 10 };
const groups = process.argv[2].split(',');
const outFile = process.argv[3] || '/mnt/archil/buffy/work/egx-instinct/sens_all.json';
const out = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {};
for (const g of groups) {
  const keys = K[g], kMode = g.endsWith('k');
  const tr = tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, variant: kMode ? 7 : 16, rule: kMode ? 'any' : 'all', trailPct: 0.25 });
  const row = { trades: tr.length, v: {} };
  for (const v of VAR) {
    const sim = simulate(ctx, tr, Object.assign({}, BASE, v.o || {}));
    let bioc = false;
    for (const t of sim.closed) if (ctx.stocks[t.si].t === 'BIOC') bioc = true;
    row.v[v.n] = { c: +metrics(ctx, sim, [2017, 2026]).cum.toFixed(1), r: +metrics(ctx, sim, [2024, 2026]).cum.toFixed(1), blocked: sim.blocked ? sim.blocked.slots : null, bioc };
  }
  out[g] = row;
  console.log(g, 'base', row.v.base.c, 'mom', row.v.mom.c, 'liq', row.v.liq.c, 'rand', row.v.random.c, 'cheap', row.v.cheap.c, 's7', row.v.slots7.c, 's12', row.v.slots12.c, 'free', row.v.noslot.c);
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
}
console.log('done');
