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
const keys = 'ats+pac+volob'.split('+');
function run(c) {
  const tr = tradesFor(c, { keys, exitKeys: keys, rule: 'all', sigExit: true });
  const sim = simulate(c, tr, { eligSets: sets, liqCap: 0.05, wholeShares: true });
  return sim.closed.filter(t => t.entryYear >= 2024).sort((a,b)=>b.pct-a.pct);
}
const c2 = { ...ctx, stocks: ctx.stocks.filter(s => s.t !== 'UPMS') };
const A = run(ctx), B = run(c2);
console.log('base n', A.length, 'top5', A.slice(0,5).map(t=>t.ticker+' '+t.entryDate+' '+t.pct.toFixed(0)).join(' | '));
console.log('noUPMS n', B.length, 'top5', B.slice(0,5).map(t=>t.ticker+' '+t.entryDate+' '+t.pct.toFixed(0)).join(' | '));
const ka = new Set(A.map(t=>t.ticker+t.entryDate)), kb = new Set(B.map(t=>t.ticker+t.entryDate));
console.log('only base:', [...ka].filter(x=>!kb.has(x)).join(', '));
console.log('only noUPMS:', [...kb].filter(x=>!ka.has(x)).join(', '));
const u = A.find(t=>t.ticker==='UPMS'); console.log('UPMS in G07:', u ? u.entryDate+' '+u.closeDate+' '+u.pct.toFixed(1) : 'none');
