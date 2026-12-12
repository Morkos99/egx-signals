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
const G = [['G01','dcmid+emax_50_200+radarS+rtx'],['G02','blackflag+dcmid+radarT+rtx'],['G03','dcmid+obvfc+rtx+volob'],['G04','bayes_int+smctl+trendmagic'],['G05','btm+scalp'],['G06','ema73050200+rtx+smctl+trendmagic'],['G07','ats+pac+volob'],['G08','apex+smctl+trendmagic'],['G09','ats+frama+obvfc'],['G10','ats+bayes_int+blackflag+frama'],['G11','arrsi+blackflag+cdst+cts+mso+scalp+scm+utlr+zlema+zlts']];
for (const drop of [null, 'UPMS']) {
  const c2 = drop ? { ...ctx, stocks: ctx.stocks.filter(s => s.t !== drop) } : ctx;
  const rows = [];
  for (const [gn,key] of G) {
    const keys = key.split('+');
    const tr = tradesFor(c2, { keys, exitKeys: keys, rule: 'all', sigExit: true });
    const sim = simulate(c2, tr, { eligSets: sets, liqCap: 0.05, wholeShares: true });
    const m = metrics(c2, sim, [2024,2026]);
    rows.push([gn, +m.cum.toFixed(1), m.trades]);
  }
  console.log(drop || 'base', JSON.stringify(rows));
}
