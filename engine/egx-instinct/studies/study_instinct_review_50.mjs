// بند 50 — إعادة تشغيل استراتيجيات V2/V3 في محركنا بكامل التكاليف.
// Study only: does not change any published number (G50, the 48, G49, paper, docs/).
// Engine: same 275 live universe + 60-session 250,000 EGP liquidity floor per entry, armSim('base')
// (10 slots, whole shares, 0.18% + 2 EGP per order, 0.5% slippage, EGX tick grid, 5% ADV cap),
// signal at close and execution at the next close.
// Exits available in our engine: flipany (variant 10 kExit 1), flip2 (variant 10 kExit 2),
// be15t15 (variant 0), atr2 (variant 1), atr3 (variant 2).
// psar / amts15 / hold120 have no executable exit in our engine and are NOT measured (no invented definition).
// Usage: node engine/egx-instinct/studies/study_instinct_review_50.mjs <input.json> <output.json>
import fs from 'fs';
import path from 'path';
import { loadUniverse, tradesFor, simulate, metrics } from '../packtest/pk/src/combo/measure.mjs';
import { armSim, loadLiveUniverse } from '../packtest/pk/src/combo/groups.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const COMBO = path.resolve(import.meta.dirname, '..', 'packtest', 'pk', 'src', 'combo');
const STATE_DIR = path.join(COMBO, 'state_cache');
const inputPath = process.argv[2];
const outputPath = process.argv[3];
if (!inputPath || !outputPath) throw new Error('usage: study_instinct_review_50.mjs <input.json> <output.json>');

const input = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
const EXIT_OPTS = {
  flipany: { variant: 10, kExit: 1 },
  flip2: { variant: 10, kExit: 2 },
  be15t15: { variant: 0 },
  atr2: { variant: 1 },
  atr3: { variant: 2 },
};
const NOT_MEASURED_EXIT = {
  psar: 'مؤشر psar موجود، لكن مفيش خروج PSAR في المحرك؛ التعريف التنفيذي ناقص.',
  amts15: 'مؤشر amts موجود، لكن مفيش خروج AMTS15 في المحرك؛ التعريف التنفيذي ناقص.',
  hold120: 'مفيش خروج hold120 موثق في المحرك؛ التعريف التنفيذي ناقص.',
};

const ctx = await loadLiveUniverse(loadUniverse);
const strategies = input.strategies || [];
const neededKeys = [...new Set(strategies.filter(s => EXIT_OPTS[s.exit]).flatMap(s => s.components))];

async function ensureStates() {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  const need = ctx.prepped.reduce((a, st) => a + st.n, 0);
  for (const key of neededKeys) {
    const file = path.join(STATE_DIR, key + '.bin');
    if (fs.existsSync(file) && fs.statSync(file).size === need) continue;
    const port = await import(path.join(COMBO, '..', 'ports', key.startsWith('lnl') ? 'p_lnl.mjs' : 'p_' + key + '.mjs'));
    const parts = [];
    for (const st of ctx.prepped) {
      const arr = key === 'lnl80' ? port.state(st.bars, { k1: 0.8, k2: 1.0 })
        : key === 'lnl' ? port.state(st.bars, { k1: 1.2, k2: 1.0 })
          : port.state(st.bars, {});
      parts.push(Buffer.from(arr.buffer, arr.byteOffset, arr.length));
    }
    fs.writeFileSync(file, Buffer.concat(parts));
    console.log('state built', key);
  }
}
await ensureStates();

function sharpeOf(sim, win = [2017, 2026]) {
  const cal = ctx.cal;
  let g0 = 0, g1 = sim.G - 1;
  while (g0 < sim.G && +cal[g0].slice(0, 4) < win[0]) g0++;
  while (g1 >= 0 && +cal[g1].slice(0, 4) > win[1]) g1--;
  const rs = [];
  let prev = 100000;
  for (let g = g0; g <= g1; g++) {
    if (prev > 0) rs.push(sim.eq[g] / prev - 1);
    prev = sim.eq[g];
  }
  const mean = rs.reduce((a, x) => a + x, 0) / (rs.length || 1);
  const sd = rs.length > 1 ? Math.sqrt(rs.reduce((a, x) => a + (x - mean) ** 2, 0) / (rs.length - 1)) : 0;
  return sd > 0 ? mean / sd * Math.sqrt(252) : 0;
}

function score(trades) {
  const sim = simulate(ctx, trades, armSim('base'));
  const m = metrics(ctx, sim, [2017, 2026]);
  return {
    cum: +m.cum.toFixed(4),
    cagr: +m.geo.toFixed(4),
    dd: +m.dd.toFixed(4),
    sharpe: +sharpeOf(sim).toFixed(4),
    trades: m.trades,
    winRate: +m.winRate.toFixed(4),
    exposure: +m.avgExposure.toFixed(4),
  };
}

const results = {};
for (const s of strategies) {
  if (!EXIT_OPTS[s.exit]) {
    results[s.key] = {
      key: s.key, exit: s.exit, status: 'unmeasured',
      reason: NOT_MEASURED_EXIT[s.exit] || 'خروج غير منفذ في المحرك.',
      engine: null,
    };
    continue;
  }
  const tr = tradesFor(ctx, { keys: s.components, exitKeys: s.components, limitUp: 0.195, ...EXIT_OPTS[s.exit] });
  const m = score(tr);
  results[s.key] = { key: s.key, exit: s.exit, status: 'measured', engine: m };
  console.log(s.key.padEnd(38), `cum ${String(m.cum.toFixed(1)).padStart(9)}% | win ${m.winRate.toFixed(1)}% | trades ${m.trades}`);
}

const out = {
  generatedAt: new Date().toISOString(),
  dataLastDate: ctx.cal[ctx.G - 1],
  universe: { stocks: ctx.stocks.length, prepped: ctx.prepped.length, watchlist: 275, liquidityFloorEgp: 250000, liquidityWindowSessions: 60 },
  settings: {
    arm: 'armSim(base): 10 slots, whole shares, feePct 0.0018, feeFlat 2 EGP per order, liqCap 0.05 of ADV, liqFloorEgp 250000, advWin 60',
    slippagePct: 0.5, tickGrid: '0.01 >= 2 EGP, 0.001 < 2 EGP',
    execution: 'signal at close; entry/exit at next session close with slippage; zero-volume bars untradeable',
    exitVariants: {
      flipany: 'variant 10, kExit 1',
      flip2: 'variant 10, kExit 2',
      be15t15: 'variant 0',
      atr2: 'variant 1',
      atr3: 'variant 2',
    },
  },
  statesBuilt: neededKeys.filter(k => fs.existsSync(path.join(STATE_DIR, k + '.bin'))),
  results,
};
fs.writeFileSync(outputPath, JSON.stringify(out, null, 2) + '\n');
console.log('wrote', outputPath, 'strategies', strategies.length, 'measured', Object.values(results).filter(x => x.status === 'measured').length);
