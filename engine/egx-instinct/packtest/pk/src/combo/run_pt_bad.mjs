// run_pt.mjs — measure combos on the POINT-IN-TIME universe.
// Universe = the 169 names in the price file, filtered per session by elig3.csv
// (adv250 >= 250,000 EGP over the market's last 250 sessions, missing bar = 0,
//  and >= 250 market sessions of history since the stock's own first session).
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';

const ELIG = process.argv[2] || '/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets = new Map();
for (const line of fs.readFileSync(ELIG, 'utf8').trim().split('\n').slice(1)) {
  const p = line.trim().split(',');
  if (p[5] !== 'TRUE') continue;
  if (!sets.has(p[0])) sets.set(p[0], new Set());
  sets.get(p[0]).add(p[1]);
}
console.log('elig dates', sets.size, 'on 2019-01-02', (sets.get('2019-01-02') || new Set()).size);

const ctx = await loadUniverse({ floor: false });
// explicit bad-bar rule: volume == 0 AND open==high==low==close (frozen bar printed at the previous close)
for (const st of ctx.stocks) {
  const bad = new Uint8Array(st.n);
  for (let i = 0; i < st.n; i++) { const b = st.bars[i]; if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1; }
  st.bad = bad;
}
console.log('stocks in ctx', ctx.stocks.length, 'calendar', ctx.cal.length);

const COMBOS = [
  'bayes_int+smctl+trendmagic',
  'ats+pac+volob',
  'apex+smctl+trendmagic',
  'ats+frama+obvfc',
  'btm+scalp',
  'arrsi+blackflag+cdst+cts+mso+scalp+scm+utlr+zlema+zlts',
  'ats+bayes_int+blackflag+frama',
  'ema73050200+rtx+smctl+trendmagic',
  'blackflag+dcmid+radarT+rtx',
  'dcmid+emax_50_200+radarS+rtx',
  'dcmid+obvfc+rtx+volob',
];
const P = [[2019, 2021], [2022, 2023], [2024, 2026], [2019, 2026]];
const out = [];
for (const c of COMBOS) {
  const keys = c.split('+');
  const tr = tradesFor(ctx, { keys, exitKeys: keys, rule: 'all', sigExit: true });
  const sim = simulate(ctx, tr, { eligSets: sets, liqCap: 0.05 });
  const row = { combo: c, trades: tr.length, univBlocked: sim.blocked.univ, slots: sim.blocked.slots };
  for (const w of P) {
    const m = metrics(ctx, sim, w);
    row[`${w[0]}-${w[1]}`] = m.cum.toFixed(1);
    row[`dd${w[0]}-${w[1]}`] = m.dd.toFixed(1);
    row[`n${w[0]}-${w[1]}`] = m.trades;
  }
  out.push(row);
  console.log(c, JSON.stringify(row));
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/pt_results_liq5_bad710.json', JSON.stringify(out, null, 1));
console.log('done');
