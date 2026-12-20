// live_signals.mjs — the live/paper signal sheet for the 48 published groups.
// Universe: every stock with price data. The only exclusion is the 250,000 EGP liquidity floor,
// applied per signal, so a thin name is REPORTED with its reason instead of silently disappearing.
// Writes docs/live/signals.json (base groups) or signals_<arm>.json when ARM=h / ARM=p.
import fs from 'fs';
import { loadUniverse, tradesFor, simulate } from './measure.mjs';
import { groupSpecs, loadLiveUniverse, WHY } from './groups.mjs';

const WORK = process.env.EGX_WORK || '/mnt/archil/buffy/work';
const OUT = (process.env.EGX_DOCS || (WORK + '/egx-dashboard/docs')) + '/live';
fs.mkdirSync(OUT, { recursive: true });

const ARM = process.env.ARM || 'base';
const ctx = await loadLiveUniverse(loadUniverse);
const out = {};

for (const spec of groupSpecs().filter(s => s.arm === ARM)) {
  const tr = tradesFor(ctx, spec.trade);
  const sim = simulate(ctx, tr, spec.sim);
  const sig = [];
  for (const t of sim.closed) sig.push([t.entryDate, t.ticker, 1, '', t.entryPx, +t.pct.toFixed(2), t.closeDate]);
  for (const b of sim.blocked.list) sig.push([b.date, b.ticker, 0, b.why, null, null, null]);
  sig.sort((a, b) => a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : (a[1] < b[1] ? -1 : 1));
  // equity curve: weekly sample of daily equity
  const eq = [];
  let last = null;
  for (let i = 0; i < sim.eq.length; i++) {
    const d = sim.cal[i];
    if (!d) continue;
    if (last === null || i % 5 === 0 || i === sim.eq.length - 1) { eq.push([d, Math.round(sim.eq[i])]); last = i; }
  }
  out[spec.name] = { n: spec.name, why: WHY, sig, eq };
  console.log(spec.name, 'signals', sig.length, 'eq', eq.length);
}

const file = ARM === 'base' ? 'signals.json' : `signals_${ARM}.json`;
fs.writeFileSync(`${OUT}/${file}`, JSON.stringify(out));
console.log('wrote', file, 'size', fs.statSync(`${OUT}/${file}`).size);
