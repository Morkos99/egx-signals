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
const VAR = [{n:'base'}, {n:'ma200->7',ma:200,s:7},{n:'ma200->5',ma:200,s:5},{n:'ma100->5',ma:100,s:5},{n:'ma200->0? '}];
const V2 = [{n:'base'}, {n:'ma200->7',ma:200,s:7},{n:'ma200->5',ma:200,s:5},{n:'ma200->3',ma:200,s:3},{n:'ma100->3',ma:100,s:3}];
const agg = {};
const W = [[2019,2023],[2024,2026]];
for (const [gn,c] of G) {
  const keys = c.split('+');
  const tr = tradesFor(ctx, { keys, exitKeys: keys, rule: 'all', sigExit: true });
  const out = [];
  for (const v of V2) {
    const opts = { eligSets: sets, liqCap: 0.05, wholeShares: true };
    if (v.ma) opts.marketFilter = { ma: v.ma, form: 'slots', slotsBelow: v.s, warm: true };
    const sim = simulate(ctx, tr, opts);
    const r = {};
    for (const w of W) { const m = metrics(ctx, sim, w); r['c'+w[0]] = +m.cum.toFixed(1); r['d'+w[0]] = +m.dd.toFixed(1); }
    out.push({ v: v.n, ...r });
    for (const w of W) { const k = w[0]+'|'+v.n; agg[k] = agg[k] || { cum: 0, dd: 0, n: 0 }; agg[k].cum += r['c'+w[0]]; agg[k].dd += r['d'+w[0]]; agg[k].n++; }
  }
  console.log(gn, JSON.stringify(out));
}
for (const k of Object.keys(agg).sort()) { const a = agg[k]; console.log('AVG', k, 'cum', (a.cum/a.n).toFixed(1), 'dd', (a.dd/a.n).toFixed(1)); }
