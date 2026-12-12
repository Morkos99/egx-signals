// Fewer-signal test: filter the candidate list so the 10 slots are not a lottery.
// usage: node filter_exp.mjs G08 [N]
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
const g = process.argv[2] || 'G08', N = +(process.argv[3] || 100);
const keys = G[g];
const all = tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, variant: 16, rule: 'all', trailPct: 0.25 });
const mom = (t, n) => { const st = ctx.stocks[t.si], i = t.e, j = i - n; if (j < 0 || !(st.c[j] > 0)) return null; return st.c[i] / st.c[j] - 1; };
const val = (t) => { const st = ctx.stocks[t.si]; const b = st.bars[t.e]; return b[4] * b[5]; };
const FILTERS = [
  { n: 'none', f: () => true },
  { n: 'mom60>0', f: t => { const m = mom(t, 60); return m === null ? false : m > 0; } },
  { n: 'mom60>5%', f: t => { const m = mom(t, 60); return m === null ? false : m > 0.05; } },
  { n: 'mom60>10%', f: t => { const m = mom(t, 60); return m === null ? false : m > 0.10; } },
  { n: 'price>1', f: t => ctx.stocks[t.si].c[t.e] > 1 },
  { n: 'price>2', f: t => ctx.stocks[t.si].c[t.e] > 2 },
  { n: 'value>500k', f: t => val(t) >= 500000 },
  { n: 'value>1M', f: t => val(t) >= 1000000 },
  { n: 'mom60>0+value>500k', f: t => { const m = mom(t, 60); return m !== null && m > 0 && val(t) >= 500000; } },
];
const BASE = { eligSets: sets, liqCap: 0.05, wholeShares: true, feePct: 0.0018, feeFlat: 2, start: 100000, slots: 10 };
const out = [];
for (const F of FILTERS) {
  const tr = all.filter(F.f);
  const simA = simulate(ctx, tr, Object.assign({}, BASE));
  const alpha = +metrics(ctx, simA, [2017, 2026]).cum.toFixed(1);
  const alphaR = +metrics(ctx, simA, [2024, 2026]).cum.toFixed(1);
  const blocked = simA.blocked ? simA.blocked.slots : null;
  const vals = [];
  for (let s = 1; s <= N; s++) {
    const sim = simulate(ctx, tr, Object.assign({}, BASE, { rank: 'seeded', seed: s * 7919 }));
    vals.push(+metrics(ctx, sim, [2017, 2026]).cum.toFixed(1));
  }
  const a = vals.slice().sort((x, y) => x - y);
  const q = p => a[Math.min(a.length - 1, Math.floor(p * a.length))];
  const row = { f: F.n, sig: tr.length, blocked, alpha, alphaR, p10: q(0.1), med: q(0.5), p90: q(0.9) };
  out.push(row);
  console.log(F.n.padEnd(22), 'sig', String(tr.length).padStart(4), 'blocked', String(blocked).padStart(4), '| alpha', String(alpha).padStart(8), '| med', String(row.med).padStart(8), 'p10', String(row.p10).padStart(8), 'p90', String(row.p90).padStart(8), '| 2024 alpha', alphaR);
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/filter_' + g + '.json', JSON.stringify(out, null, 1));
