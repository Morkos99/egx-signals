// build_states.mjs — build the per-key state cache in bounded batches (resumable).
// Usage: node build_states.mjs --max 25
import fs from 'fs'; import path from 'path';
import { loadBarsCached } from './data_cache.mjs';
import { prepStock } from './lib.mjs';
const DIR = import.meta.dirname;
const argv = process.argv.slice(2);
const MAX = argv.includes('--max') ? +argv[argv.indexOf('--max') + 1] : 20;
const reg = JSON.parse(fs.readFileSync(path.join(DIR, 'registry_95.json'), 'utf8'));
const keys = reg.entries.filter(e => e.port).map(e => e.key).sort();
const { tickers } = await loadBarsCached();
const stocks = [];
for (const t of tickers) { const st = prepStock(t.bars); if (!(st.i0 < st.n - 2)) continue; stocks.push(st); }
const NEED = stocks.reduce((a, st) => a + st.n, 0);
const CACHE = path.join(DIR, 'state_cache');
fs.mkdirSync(CACHE, { recursive: true });
const ok = k => { const f = path.join(CACHE, k + '.bin'); return fs.existsSync(f) && fs.statSync(f).size === NEED; };
let built = 0;
for (const k of keys) {
  if (ok(k)) continue;
  if (built >= MAX) break;
  const m = await import(path.join(DIR, '..', 'ports', 'p_' + k + '.mjs'));
  const arr = stocks.map(st => m.state(st.bars, {}));
  fs.writeFileSync(path.join(CACHE, k + '.bin'), Buffer.concat(arr.map(a => Buffer.from(a.buffer, a.byteOffset, a.length))));
  built++;
}
const done = keys.filter(ok).length;
console.log(`built ${built} | ${done}/${keys.length} keys ready | stocks ${stocks.length} | bytes ${NEED}`);
