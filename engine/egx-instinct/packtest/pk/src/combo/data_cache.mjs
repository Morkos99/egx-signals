// data_cache.mjs — loadBars() with a binary cache, so repeated chunk runs start in ~1s instead of rebuilding the .ts pipeline.
import fs from 'fs';
import path from 'path';
import { loadBars } from './data.mjs';
const DIR = import.meta.dirname;
const META = path.join(DIR, 'bars_cache.json');
const BIN = path.join(DIR, 'bars_cache.bin');

export async function loadBarsCached() {
  if (fs.existsSync(META) && fs.existsSync(BIN)) {
    const meta = JSON.parse(fs.readFileSync(META, 'utf8'));
    const buf = fs.readFileSync(BIN);
    const tickers = [];
    let off = 0;
    for (const t of meta.tickers) {
      const n = t.dates.length;
      const nums = new Float64Array(buf.buffer, buf.byteOffset + off, n * 5); off += n * 40;
      const bars = new Array(n);
      for (let i = 0; i < n; i++) bars[i] = [t.dates[i], nums[i * 5], nums[i * 5 + 1], nums[i * 5 + 2], nums[i * 5 + 3], nums[i * 5 + 4]];
      tickers.push({ t: t.t, n: t.n, bars, flags: new Set(t.flags) });
    }
    return { tickers, meta: meta.meta };
  }
  const { tickers, meta } = await loadBars();
  const dates = [], nums = [];
  const tmeta = [];
  for (const t of tickers) {
    const d = [], arr = new Float64Array(t.bars.length * 5);
    t.bars.forEach((r, i) => { d.push(r[0]); for (let q = 0; q < 5; q++) arr[i * 5 + q] = r[q + 1]; });
    dates.push(d); nums.push(Buffer.from(arr.buffer));
    tmeta.push({ t: t.t, n: t.n, dates: d, flags: [...(t.flags || [])] });
  }
  fs.writeFileSync(META, JSON.stringify({ meta, tickers: tmeta }));
  fs.writeFileSync(BIN, Buffer.concat(nums));
  return { tickers, meta };
}
