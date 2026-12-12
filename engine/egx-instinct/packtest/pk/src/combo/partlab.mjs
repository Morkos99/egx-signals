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
const G = { G01:['dcmid','emax_50_200','radarS','rtx'], G02:['blackflag','dcmid','radarT','rtx'], G03:['dcmid','obvfc','rtx','volob'], G04:['bayes_int','smctl','trendmagic'], G05:['btm','scalp'], G06:['ema73050200','rtx','smctl','trendmagic'], G07:['ats','pac','volob'], G08:['apex','smctl','trendmagic'], G09:['ats','frama','obvfc'], G10:['ats','bayes_int','blackflag','frama'], G11:['lnl','mso'], G11b:['lnl80','mso'] };
const KL = { G01:'dcmid,emax_50_200,radarS,rtx', G06:'ema73050200,rtx,smctl,trendmagic', G09:'ats,frama,obvfc', G10:'ats,bayes_int,blackflag,frama' };
const BASE = { eligSets: sets, liqCap: 0.05, wholeShares: true, feePct: 0.0018, feeFlat: 2, start: 100000, slots: 10 };
function posWin(sim) {
  const m = new Map();
  for (const t of sim.closed) { const k = t.ticker + '|' + t.entryDate; m.set(k, (m.get(k) || 0) + t.proceeds); }
  const out = new Map();
  for (const t of sim.closed) { const k = t.ticker + '|' + t.entryDate; if (!out.has(k)) out.set(k, { cost: t.outlay, pack: false }); }
  return { positions: out.size };
}
const res = {};
for (const g of Object.keys(G)) {
  const kMode = g.endsWith('k');
  const keys = kMode ? KL[g.slice(0, -1)].split(',') : G[g];
  const all = tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, variant: kMode ? 7 : 16, rule: kMode ? 'any' : 'all', trailPct: 0.25 });
  res[g] = {};
  for (const [vn, extra] of Object.entries({ base: {}, p30q: { partial: { at: 0.30, frac: 0.25 } }, p50q: { partial: { at: 0.50, frac: 0.25 } }, p100q: { partial: { at: 1.00, frac: 1 / 3 } } })) {
    const sim = simulate(ctx, all, Object.assign({}, BASE, extra));
    const m = metrics(ctx, sim, [2017, 2026]);
    // position-level win: group the closed chunks by ticker+entry date
    const map = new Map();
    for (const t of sim.closed) { const k = t.ticker + '|' + t.entryDate; const a = map.get(k) || { cost: 0, back: 0 }; a.cost += t.outlay * (t.shares / (t.shares || 1)); a.back += t.proceeds; map.set(k, a); }
    let pw = 0, pn = 0;
    for (const [, a] of map) { pn++; if (a.back > a.cost) pw++; }
    res[g][vn] = { cum: +m.cum.toFixed(0), chunkWin: +m.winRate.toFixed(0), mean: +m.meanPct.toFixed(1), n: m.trades, best: +m.bestPct.toFixed(0), posWin: +(100 * pw / pn).toFixed(0), pos: pn };
    const r = res[g][vn];
    console.log(g.padEnd(5), vn.padEnd(5), 'ret', String(r.cum).padStart(6), 'posWin%', String(r.posWin).padStart(3), 'chunkWin%', String(r.chunkWin).padStart(3), 'mean', String(r.mean).padStart(6), 'n', String(r.n).padStart(4), 'best', String(r.best).padStart(4));
  }
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/partlab.json', JSON.stringify(res, null, 1));
