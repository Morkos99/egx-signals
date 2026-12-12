import fs from 'fs';
import { loadUniverse, tradesFor, simulate } from './measure.mjs';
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
const cal = ctx.cal;
const idx = (d) => { let k=-1; for(let i=0;i<cal.length;i++) if(cal[i]<=d) k=i; else break; return k; };
const i23 = idx('2023-12-31'), i24 = idx('2024-12-31'), i25 = idx('2025-12-31'), i26 = idx('2026-12-31');
console.log('last sessions:', cal[i23], cal[i24], cal[i25], cal[i26]);
for (const [n,c] of G) {
  const keys = c.split('+');
  const tr = tradesFor(ctx, { keys, exitKeys: keys, rule: 'all', sigExit: true });
  const sim = simulate(ctx, tr, { eligSets: sets, liqCap: 0.05, wholeShares: true });
  const b = sim.eq[i23];
  const v = (i) => (100000 * sim.eq[i] / b);
  console.log(n, 'end2024', Math.round(v(i24)).toLocaleString('en-US'), 'end2025', Math.round(v(i25)).toLocaleString('en-US'), 'now', Math.round(v(i26)).toLocaleString('en-US'));
}
