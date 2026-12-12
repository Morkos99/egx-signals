import fs from 'fs';
import { loadUniverse, tradesFor, simulate } from './measure.mjs';
const sets = new Map();
for (const line of fs.readFileSync('/mnt/archil/buffy/work/egx-instinct/elig3.csv', 'utf8').trim().split('\n').slice(1)) {
  const p = line.trim().split(',');
  if (p[5] !== 'TRUE') continue;
  if (!sets.has(p[0])) sets.set(p[0], new Set());
  sets.get(p[0]).add(p[1]);
}
const ctx = await loadUniverse({ floor: false });
for (const st of ctx.stocks) { const bad = new Uint8Array(st.n); for (let i = 0; i < st.n; i++) { const b = st.bars[i]; if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1; } st.bad = bad; }
const COMBOS = [
  'bayes_int+smctl+trendmagic','ats+pac+volob','apex+smctl+trendmagic','ats+frama+obvfc','btm+scalp',
  'arrsi+blackflag+cdst+cts+mso+scalp+scm+utlr+zlema+zlts','ats+bayes_int+blackflag+frama',
  'ema73050200+rtx+smctl+trendmagic','blackflag+dcmid+radarT+rtx','dcmid+emax_50_200+radarS+rtx','dcmid+obvfc+rtx+volob'];
const out = ['group,ticker,entry_date,exit_date,entry_price,exit_price,pct,open'];
let rows = 0;
for (const c of COMBOS) {
  const keys = c.split('+');
  const tr = tradesFor(ctx, { keys, exitKeys: keys, rule: 'all', sigExit: true });
  const sim = simulate(ctx, tr, { eligSets: sets, liqCap: 0.05 });
  const g = c.replace(/,/g, ';');
  for (const p of sim.closed) {
    out.push([g, p.ticker, p.entryDate, p.closeDate, p.entryPx.toFixed(4), p.exitPx.toFixed(4), p.pct.toFixed(2), p.open ? 1 : 0].join(','));
    rows++;
  }
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/pt_trades_bad710.csv', out.join('\n'));
console.log('rows', rows);
