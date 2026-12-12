import fs from 'fs';
import path from 'path';
// the cache is built by src/backup/build_cache.mjs and sits inside the project
const cachePath = path.join(import.meta.dirname, '..', 'backup', '.cache', 'cache_bars.json');
if (!fs.existsSync(cachePath)) {
  console.error('missing ' + cachePath + ' - run: node src/backup/build_cache.mjs');
  process.exit(1);
}
const cache = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
const want = ['COMI', 'HRHO', 'ETEL', 'SWDY', 'EAST', 'MFPC', 'ORAS'];
const tks = want.filter(t => cache[t]).slice(0, 5);
const keys = process.argv.slice(2);
console.log('tickers:', tks.join(' '), '| series len:', tks.map(t => cache[t].length).join(','));
console.log('key'.padEnd(12), tks.map(t => t.padStart(7)).join(' '), '  avgLong  avgFlips  flag');
for (const k of keys) {
  let mod;
  try { mod = await import(`./p_${k}.mjs`); } catch (e) { console.log(k.padEnd(12), 'LOAD-ERROR'.padStart(7), String(e.message).slice(0, 60)); continue; }
  const longs = [], flips = [];
  for (const t of tks) {
    const bars = cache[t];
    let st;
    try { st = mod.state(bars); } catch (e) { console.log(k.padEnd(12), 'RUN-ERROR'.padStart(7), String(e.message).slice(0, 60)); break; }
    let c = 0; for (let i = 0; i < st.length; i++) c += st[i];
    longs.push(100 * c / st.length);
    let f = 0;
    for (let i = 1; i < bars.length; i++) if (bars[i][0] >= '2024-01-01' && st[i] !== st[i - 1]) f++;
    flips.push(f);
  }
  const al = longs.reduce((a, x) => a + x, 0) / longs.length;
  const af = flips.reduce((a, x) => a + x, 0) / flips.length;
  const flag = (longs.every(x => x === 0) || longs.every(x => x === 100)) ? 'BAD(0/100)' : (af < 3 ? 'LOW-FLIP' : 'ok');
  console.log(k.padEnd(12), longs.map(x => x.toFixed(1).padStart(7)).join(' '), '  ' + al.toFixed(1).padStart(6) + '  ' + af.toFixed(1).padStart(7) + '  ' + flag);
}
