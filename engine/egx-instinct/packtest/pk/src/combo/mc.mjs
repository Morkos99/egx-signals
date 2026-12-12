// Monte Carlo over the slot lottery: same signals, same rule, N random orderings.
// usage: node mc.mjs G08 40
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
const KL={G01:'dcmid,emax_50_200,radarS,rtx',G06:'ema73050200,rtx,smctl,trendmagic',G09:'ats,frama,obvfc',G10:'ats,bayes_int,blackflag,frama'};
const g = process.argv[2] || 'G08', N = +(process.argv[3] || 40), SLOTS = +(process.argv[4] || 10);
const kMode = g.endsWith('k');
const keys = kMode ? KL[g.slice(0,-1)].split(',') : G[g];
const tr = tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, variant: 16, rule: 'all', variant: kMode ? 7 : 16, rule: kMode ? 'any' : 'all', trailPct: 0.25 });
const BASE = { eligSets: sets, liqCap: 0.05, wholeShares: true, feePct: 0.0018, feeFlat: 2, start: 100000, slots: SLOTS };
const vals = [];
const t0 = Date.now();
for (let s = 1; s <= N; s++) {
  const sim = simulate(ctx, tr, Object.assign({}, BASE, { rank: process.env.RANKQ === 'prof' ? 'prof' : 'seeded', seed: s * 7919 }));
  vals.push({ s, c: +metrics(ctx, sim, [2017, 2026]).cum.toFixed(1), r: +metrics(ctx, sim, [2024, 2026]).cum.toFixed(1) });
}
const arr = vals.map(v => v.c).sort((a, b) => a - b);
const q = p => arr[Math.min(arr.length - 1, Math.floor(p * arr.length))];
console.log(g, 'n', N, 'in', ((Date.now() - t0) / 1000).toFixed(1) + 's');
console.log('min', arr[0], 'p10', q(0.1), 'median', q(0.5), 'p90', q(0.9), 'max', arr[arr.length - 1], 'mean', +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(0));
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/mc_' + g + '.json', JSON.stringify(vals));
