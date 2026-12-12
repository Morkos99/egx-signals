// Exit sweep: one entry rule per group (unchanged), many exit rules.
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';

const ELIG = '/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const OUT = '/mnt/archil/buffy/work/egx-instinct/exit_sweep';
fs.mkdirSync(OUT, { recursive: true });

const sets = new Map();
for (const line of fs.readFileSync(ELIG, 'utf8').trim().split('\n').slice(1)) {
  const p = line.trim().split(',');
  if (p[5] !== 'TRUE') continue;
  if (!sets.has(p[0])) sets.set(p[0], new Set());
  sets.get(p[0]).add(p[1]);
}

const G = {
  G11: 'lnl+mso',
  G01: 'dcmid+emax_50_200+radarS+rtx',
  G02: 'blackflag+dcmid+radarT+rtx',
  G03: 'dcmid+obvfc+rtx+volob',
  G04: 'bayes_int+smctl+trendmagic',
  G05: 'btm+scalp',
  G06: 'ema73050200+rtx+smctl+trendmagic',
  G07: 'ats+pac+volob',
  G08: 'apex+smctl+trendmagic',
  G09: 'ats+frama+obvfc',
  G10: 'ats+bayes_int+blackflag+frama',
};

const ctx = await loadUniverse();
for (const st of ctx.stocks) {
  const bad = new Uint8Array(st.n);
  for (let i = 0; i < st.n; i++) {
    const b = st.bars[i];
    if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1;
  }
  st.bad = bad;
}

const MECH = ['BE 15/15', 'ATR x2', 'ATR x3', 'Trail 15%', 'Trail 20%', 'Trail 25%', 'Break 20-low'];
const WINDOWS = [[2019, 2023], [2024, 2026]];

function score(tr) {
  return WINDOWS.map(([a, b]) => {
    const sim = simulate(ctx, tr, { eligSets: sets, liqCap: 0.05, wholeShares: true, feePct: 0.0018, feeFlat: 2 });
    const m = metrics(ctx, sim, [a, b]);
    return { w: `${a}-${String(b).slice(2)}`, cum: +m.cum.toFixed(1), dd: +m.dd.toFixed(1), n: m.trades, win: +m.winRate.toFixed(0), mean: +m.meanPct.toFixed(2) };
  });
}

const groups = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(G);
for (const g of groups) {
  const keys = G[g].split('+');
  const k = keys.length;
  const variants = [];
  for (let v = 0; v < 7; v++) variants.push({ label: MECH[v], opts: { variant: v } });
  for (let kk = 1; kk <= k; kk++) variants.push({ label: kk === 1 ? 'signal: any 1 flip (base)' : kk === k ? `signal: all ${k} flip` : `signal: ${kk} of ${k} flip`, opts: { variant: 10, kExit: kk } });
  for (const h of [10, 20, 40]) variants.push({ label: `time stop ${h} bars`, opts: { variant: 11, holdBars: h } });

  const rows = [];
  for (const V of variants) {
    const tr = tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, ...V.opts });
    rows.push({ exit: V.label, res: score(tr) });
  }
  fs.writeFileSync(`${OUT}/exits_${g}.json`, JSON.stringify({ group: g, keys, rows }, null, 1));
  const base = rows.find(r => r.exit.startsWith('signal: any'));
  console.log(`\n== ${g} (${G[g]})  base: ` + base.res.map(r => `${r.w} ${r.cum}% dd${r.dd}`).join(' | '));
  for (const r of rows) console.log(r.exit.padEnd(24), r.res.map(x => `${x.w} ${String(x.cum).padStart(6)}% dd${String(x.dd).padStart(4)} n${String(x.n).padStart(4)} w${x.win} m${x.mean}`).join(' | '));
}
