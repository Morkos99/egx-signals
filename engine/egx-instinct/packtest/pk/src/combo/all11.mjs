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
const COMBOS = ['bayes_int+smctl+trendmagic','ats+pac+volob','apex+smctl+trendmagic','ats+frama+obvfc','btm+scalp','arrsi+blackflag+cdst+cts+mso+scalp+scm+utlr+zlema+zlts','ats+bayes_int+blackflag+frama','ema73050200+rtx+smctl+trendmagic','blackflag+dcmid+radarT+rtx','dcmid+emax_50_200+radarS+rtx','dcmid+obvfc+rtx+volob'];
const P = [[2019, 2021], [2022, 2023], [2024, 2026]];
const out = [];
for (const c of COMBOS) {
  const keys = c.split('+');
  const tr = tradesFor(ctx, { keys, exitKeys: keys, rule: 'all', sigExit: true });
  const sim = simulate(ctx, tr, { eligSets: sets, liqCap: 0.05, wholeShares: true });
  const row = { combo: c, parts: [] };
  for (const w of P) { const m = metrics(ctx, sim, w); row.parts.push({ w: w[0]+'-'+w[1], cum: +m.cum.toFixed(1), n: m.trades, dd: +m.dd.toFixed(1), worst: +m.worstPct.toFixed(1) }); }
  out.push(row);
  console.log(c);
  for (const p of row.parts) console.log('   ', p.w, 'cum', p.cum, 'n', p.n, 'dd', p.dd, 'worst', p.worst);
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/all11_whole.json', JSON.stringify(out, null, 1));
