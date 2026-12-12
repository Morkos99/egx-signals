// Winner-profile filters, tested on every group: alpha draw + median over 100 random orderings.
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics, TICK } from './measure.mjs';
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
const volx = (t) => { const st = ctx.stocks[t.si], e = t.e; let s = 0; for (let j = e - 19; j <= e; j++) s += st.c[j] * st.bars[j][5]; return (st.c[e] * st.bars[e][5]) / ((s / 20) || 1); };
const fh = (t) => { const st = ctx.stocks[t.si], e = t.e; let h = 0; for (let j = e - 199; j <= e; j++) if (st.c[j] > h) h = st.c[j]; return st.c[e] / h - 1; };
const F = [
  { n: 'none', f: () => true },
  { n: 'vol2+nearHigh', f: t => volx(t) >= 2 && fh(t) >= -0.05 },
  { n: 'vol2+nearHigh+px<5', f: t => volx(t) >= 2 && fh(t) >= -0.05 && ctx.stocks[t.si].c[t.e] < 5 },
];
const BASE = { eligSets: sets, liqCap: 0.05, wholeShares: true, feePct: 0.0018, feeFlat: 2, start: 100000, slots: 10 };
const N = 100;
const out = {};
for (const g of Object.keys(G)) {
  const kMode = g.endsWith('k');
  const keys = kMode ? KL[g.slice(0, -1)].split(',') : G[g];
  const all = tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, variant: kMode ? 7 : 16, rule: kMode ? 'any' : 'all', trailPct: 0.25 });
  out[g] = {};
  for (const f of F) {
    const tr = all.filter(f.f);
    const simA = simulate(ctx, tr, BASE);
    const alpha = +metrics(ctx, simA, [2017, 2026]).cum.toFixed(0);
    const r24 = +metrics(ctx, simA, [2024, 2026]).cum.toFixed(0);
    const v = [];
    for (let s = 1; s <= N; s++) v.push(metrics(ctx, simulate(ctx, tr, Object.assign({}, BASE, { rank: 'seeded', seed: s * 7919 })), [2017, 2026]).cum);
    v.sort((a, b) => a - b);
    out[g][f.n] = { sig: tr.length, alpha, r24, med: +v[Math.floor(v.length / 2)].toFixed(0), p10: +v[Math.floor(0.1 * v.length)].toFixed(0) };
    const r = out[g][f.n];
    console.log(g.padEnd(5), f.n.padEnd(22), 'sig', String(r.sig).padStart(4), 'alpha', String(r.alpha).padStart(7), 'med', String(r.med).padStart(7), 'p10', String(r.p10).padStart(7), '2024', String(r.r24).padStart(6));
  }
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/filter2.json', JSON.stringify(out, null, 1));
