// Exit overlays: can we raise the win rate without losing the big movers?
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
const VAR = {
  base: { },
  hs10: { hs: 0.10 },
  hs15: { hs: 0.15 },
  hs20: { hs: 0.20 },
  t60: { time: 60, need: 0.10 },
  hs15t60: { hs: 0.15, time: 60, need: 0.10 },
};
function overlay(ctx, tr, v) {
  if (!v.hs && !v.time) return tr;
  return tr.map(t => {
    const st = ctx.stocks[t.si], e = t.e; let x = t.x;
    if (v.hs) for (let j = e + 1; j <= Math.min(x, e + 500); j++) { if (st.c[j] <= st.c[e] * (1 - v.hs)) { x = j; break; } }
    if (v.time && x - e > v.time) { const at = e + v.time; if (st.c[at] / st.c[e] - 1 < v.need) x = at; }
    return x === t.x ? t : Object.assign({}, t, { x });
  });
}
const out = {};
for (const g of Object.keys(G)) {
  const kMode = g.endsWith('k');
  const keys = kMode ? KL[g.slice(0, -1)].split(',') : G[g];
  const all = tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, variant: kMode ? 7 : 16, rule: kMode ? 'any' : 'all', trailPct: 0.25 });
  out[g] = {};
  for (const [vn, v] of Object.entries(VAR)) {
    const tr = overlay(ctx, all, v);
    const sim = simulate(ctx, tr, BASE);
    const m = metrics(ctx, sim, [2017, 2026]);
    out[g][vn] = { cum: +m.cum.toFixed(0), win: +m.winRate.toFixed(0), mean: +m.meanPct.toFixed(1), n: m.trades, best: +m.bestPct.toFixed(0), exp: +m.avgExposure.toFixed(0) };
    const r = out[g][vn];
    console.log(g.padEnd(5), vn.padEnd(8), 'ret', String(r.cum).padStart(6), 'win%', String(r.win).padStart(3), 'mean', String(r.mean).padStart(6), 'n', String(r.n).padStart(4), 'best', String(r.best).padStart(5), 'expo%', String(r.exp).padStart(3));
  }
  // his claim: what did the signals the slots refused do?
  let rej = 0, rejWin = 0, rejSum = 0, rejBig = 0;
  const sim = simulate(ctx, all, BASE);
  const taken = new Set(sim.closed.map(t => t.trade));
  for (const t of all) { if (taken.has(t)) continue; const st = ctx.stocks[t.si]; const p = (st.c[t.x] / st.c[t.e] - 1) * 100; rej++; rejSum += p; if (p > 0) rejWin++; if (p > 100) rejBig++; }
  out[g].rejected = { n: rej, win: +(100 * rejWin / rej).toFixed(0), mean: +(rejSum / rej).toFixed(1), big: +(100 * rejBig / rej).toFixed(1) };
  const rr = out[g].rejected;
  console.log(g.padEnd(5), 'REJECTED', 'n', rr.n, 'win%', rr.win, 'mean', rr.mean, '>100%', rr.big);
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/exitlab.json', JSON.stringify(out, null, 1));
