// Data for the study engine: the cleaned daily series of the study universe.
// Same pipeline as the daily scan (data.ts core 15 + src/ext 252, clean.mjs applied, universe_out excluded),
// so the engine and the scan read one identical series. Nothing is read from outside the project.
// Usage: const { tickers, meta } = await loadBars();
import fs from 'fs';
import path from 'path';

const DIR = import.meta.dirname;
const SRC = path.resolve(DIR, '..');
const TMP = path.join(DIR, '.tmp');

export async function loadBars() {
  fs.rmSync(TMP, { recursive: true, force: true });
  fs.mkdirSync(TMP, { recursive: true });
  for (const f of fs.readdirSync(SRC)) if (f.endsWith('.ts')) fs.copyFileSync(path.join(SRC, f), path.join(TMP, f));
  fs.cpSync(path.join(SRC, 'ext'), path.join(TMP, 'ext'), { recursive: true });
  for (const f of fs.readdirSync(TMP)) {
    if (!f.endsWith('.ts')) continue;
    const p = path.join(TMP, f);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/from '(\.\/[A-Za-z0-9_]+)'/g, "from '$1.ts'"));
  }

  const { STOCKS } = await import(path.join(TMP, 'data.ts'));
  const base = Date.UTC(2024, 0, 1) / 86400000;
  const idx = JSON.parse(fs.readFileSync(path.join(SRC, 'extidx.ts'), 'utf8').replace(/^[^=]*=\s*/, '').replace(/;\s*$/, ''));
  const { cleanBars } = await import(path.join(SRC, 'paper', 'clean.mjs'));
  const out = new Set(fs.readFileSync(path.join(SRC, 'backup', 'universe_out.txt'), 'utf8').split('\n').map(x => x.trim()).filter(Boolean));
  // DECISIONS 152: the engine runs on the study universe and nothing else.
  const uni = new Set(fs.readFileSync(path.join(SRC, 'backup', 'universe_179.txt'), 'utf8').split('\n').map(x => x.trim()).filter(Boolean));

  const tickers = [];
  for (const s of STOCKS) {
    if (out.has(s.t) || !uni.has(s.t)) continue;
    const { bars, flags } = cleanBars(s.t, s.bars.map(r => r.slice()));
    tickers.push({ t: s.t, n: s.n || '', q: 'core', bars, flags });
  }
  for (const [t, n, nb, ld, q] of idx) {
    if (q === 'none' || out.has(t) || !uni.has(t)) continue;
    const f = path.join(TMP, 'ext', t + '.ts');
    if (!fs.existsSync(f)) continue;
    const m = (await import(f)).default;
    const raw = m.b.map(r => [new Date((base + r[0]) * 86400000).toISOString().slice(0, 10), r[1], r[2], r[3], r[4], r[5]]);
    const { bars, flags } = cleanBars(t, raw);
    tickers.push({ t, n: n || '', q, bars, flags });
  }
  fs.rmSync(TMP, { recursive: true, force: true });

  const dates = tickers.map(x => x.bars.length ? x.bars[x.bars.length - 1][0] : '').sort();
  return {
    tickers,
    meta: { count: tickers.length, lastBar: dates[dates.length - 1], core: tickers.filter(x => x.q === 'core').length },
  };
}
