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
const G = [
 ['G01','dcmid+emax_50_200+radarS+rtx'],['G02','blackflag+dcmid+radarT+rtx'],['G03','dcmid+obvfc+rtx+volob'],
 ['G04','bayes_int+smctl+trendmagic'],['G05','btm+scalp'],['G06','ema73050200+rtx+smctl+trendmagic'],
 ['G07','ats+pac+volob'],['G08','apex+smctl+trendmagic'],['G09','ats+frama+obvfc'],['G10','ats+bayes_int+blackflag+frama'],
 ['G11','arrsi+blackflag+cdst+cts+mso+scalp+scm+utlr+zlema+zlts']];
const W=[2024,2026];
for (const [n,c] of G) {
  const keys = c.split('+');
  const tr = tradesFor(ctx, { keys, exitKeys: keys, rule: 'all', sigExit: true });
  const base = simulate(ctx, tr, { eligSets: sets, liqCap: 0.05, wholeShares: true });
  const m0 = metrics(ctx, base, W);
  const cl = base.closed.filter(t => t.closeYear >= 2024 && !t.open).sort((a,b)=>b.pct-a.pct);
  const top = cl[0];
  const tr1 = tr.filter(t => t !== top.trade);
  const s1 = simulate(ctx, tr1, { eligSets: sets, liqCap: 0.05, wholeShares: true });
  const m1 = metrics(ctx, s1, W);
  const tr3 = tr.filter(t => t !== cl[0].trade && t !== cl[1].trade && t !== cl[2].trade);
  let m3 = null;
  if (cl.length >= 3) { const s3 = simulate(ctx, tr3, { eligSets: sets, liqCap: 0.05, wholeShares: true }); m3 = metrics(ctx, s3, W); }
  console.log(n, 'base', m0.cum.toFixed(1), '| без топ1', m1.cum.toFixed(1), `(${top.ticker} +${top.pct.toFixed(0)}%)`, '| без топ3', m3 ? m3.cum.toFixed(1) : '-');
}
