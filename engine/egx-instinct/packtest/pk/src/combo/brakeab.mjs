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
const G = [['G01','dcmid+emax_50_200+radarS+rtx'],['G02','blackflag+dcmid+radarT+rtx'],['G03','dcmid+obvfc+rtx+volob'],['G04','bayes_int+smctl+trendmagic'],['G05','btm+scalp'],['G06','ema73050200+rtx+smctl+trendmagic'],['G07','ats+pac+volob'],['G08','apex+smctl+trendmagic'],['G09','ats+frama+obvfc'],['G10','ats+bayes_int+blackflag+frama']];
const V = [{n:'base'},{n:'brake200',brake:200},{n:'brake100',brake:100},{n:'brake200+7',brake:200,slots:7}];
const W = [[2019,2023],[2024,2026]];
const agg = {};
for (const [gn,c] of G) {
  const keys = c.split('+');
  const tr = tradesFor(ctx, { keys, exitKeys: keys, rule: 'all', sigExit: true });
  const out = [];
  for (const v of V) {
    const opts = { eligSets: sets, liqCap: 0.05, wholeShares: true };
    if (v.brake) opts.brake = { ma: v.brake };
    if (v.slots) opts.marketFilter = { ma: v.brake, form: 'slots', slotsBelow: v.slots, warm: true };
    const sim = simulate(ctx, tr, opts);
    const r = { v: v.n };
    for (const w of W) { const m = metrics(ctx, sim, w); r['c'+w[0]] = +m.cum.toFixed(1); r['d'+w[0]] = +m.dd.toFixed(1); r['x'+w[0]] = +m.avgExposure.toFixed(0); r['n'+w[0]] = m.trades; }
    out.push(r);
    for (const w of W) { const k = w[0]+'|'+v.n; agg[k] = agg[k] || {c:0,d:0,x:0,n:0}; agg[k].c+=r['c'+w[0]]; agg[k].d+=r['d'+w[0]]; agg[k].x+=r['x'+w[0]]; agg[k].n++; }
  }
  console.log(gn, JSON.stringify(out));
}
for (const k of Object.keys(agg).sort()) { const a=agg[k]; console.log('AVG',k,'cum',(a.c/a.n).toFixed(1),'dd',(a.d/a.n).toFixed(1),'exp',(a.x/a.n).toFixed(0)); }
