// بند 48 — خروج «قلب N» على الـ48 مسار.
// Study only: does not change the 48 published numbers, G49, G50, the paper account or docs/.
//
// For every one of the 48 paths (16 bases x base / حماية / ترتيب):
//   - one row with the path's own written exit (same tradesFor settings as the published engine)
//   - one row for each flip count 1..number of components of that path.
// Flip count c uses the existing engine variant 10 (kExit = c): exit on the close of the next
// session after at least c of the path's own keys are flat (state != 1).
//
// Universe: all 275 names with price data, per-entry liquidity floor 250,000 EGP over the last
// 60 sessions (armSim settings), same costs 0.18% + 2 EGP, slippage 0.5%, EGX tick grid,
// whole shares, 5% ADV cap, and corporate actions from engine/corporate_actions.json.
// Usage: node engine/egx-instinct/studies/study_flipcount_48.mjs
import fs from 'fs';
import path from 'path';
import { loadUniverse, tradesFor, simulate, metrics } from '../packtest/pk/src/combo/measure.mjs';
import { K, SUFFIX, armSim, loadLiveUniverse } from '../packtest/pk/src/combo/groups.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const COMBO = path.resolve(import.meta.dirname, '..', 'packtest', 'pk', 'src', 'combo');
const STATE_DIR = path.join(COMBO, 'state_cache');
const OUT_DIR = path.join(ROOT, 'reports');
const OUT_JSON = path.join(OUT_DIR, 'flipcount-48.json');
const OUT_MD = path.join(OUT_DIR, 'flipcount-48.md');

const KEYS = [...new Set(Object.values(K).flat())];

const ctx = await loadLiveUniverse(loadUniverse);
const names = [];
for (const base of Object.keys(K)) for (const arm of ['base', 'h', 'p']) names.push({ base, arm, name: base + SUFFIX[arm] });

// Build only the state files these 48 paths need, in the exact ctx.prepped order that getState reads.
async function ensureStates() {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  const need = ctx.prepped.reduce((a, st) => a + st.n, 0);
  for (const key of KEYS) {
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

function score(trades, simOpts) {
  const sim = simulate(ctx, trades, simOpts);
  const m = metrics(ctx, sim, [2017, 2026]);
  const y2026 = m.perYear.find(y => y.year === 2026);
  return {
    cum: +m.cum.toFixed(1),
    cagr: +m.geo.toFixed(2),
    dd: +m.dd.toFixed(1),
    sharpe: +sharpeOf(sim).toFixed(2),
    trades: m.trades,
    winRate: +m.winRate.toFixed(1),
    exposure: +m.avgExposure.toFixed(0),
    ret2026: y2026 ? +y2026.ret.toFixed(1) : null,
    lastEquity: Math.round(m.lastEquity),
  };
}

function writtenTrades(base, keys) {
  const kMode = base.endsWith('k');
  return tradesFor(ctx, {
    keys, exitKeys: keys, limitUp: 0.195,
    variant: kMode ? 7 : 16, rule: kMode ? 'any' : 'all', trailPct: 0.25,
  });
}

const paths = {};
const rows = [];
const t0 = Date.now();
for (const { base, arm, name } of names) {
  const keys = K[base];
  const simOpts = armSim(arm);
  const written = score(writtenTrades(base, keys), simOpts);
  const writtenRow = {
    path: name, base, arm, keys, components: keys.length,
    exit: 'written', exitLabel: 'الخروج المكتوب', exitKind: 'written',
    metrics: written,
  };
  rows.push(writtenRow);
  const flips = [];
  for (let c = 1; c <= keys.length; c++) {
    const tr = tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, variant: 10, kExit: c });
    const m = score(tr, simOpts);
    const row = {
      path: name, base, arm, keys, components: keys.length,
      exit: 'flip-' + c, exitLabel: `قلب ${c} من ${keys.length}`, exitKind: 'flip', flipCount: c,
      metrics: m, deltaCumVsWritten: +(m.cum - written.cum).toFixed(1),
    };
    flips.push(row);
    rows.push(row);
  }
  const bestFlip = [...flips].sort((a, b) => b.metrics.cum - a.metrics.cum)[0];
  paths[name] = {
    base, arm, keys, components: keys.length, simOpts,
    written: writtenRow,
    flips,
    bestFlip: bestFlip ? bestFlip.exit : null,
    bestFlipCum: bestFlip ? bestFlip.metrics.cum : null,
    deltaBestFlipVsWritten: bestFlip ? bestFlip.deltaCumVsWritten : null,
  };
  console.log(name.padEnd(10), `written ${String(written.cum).padStart(8)}% | best flip ${bestFlip ? bestFlip.exit : '-'} ${bestFlip ? bestFlip.metrics.cum : '-'}%`);
}

// ---- summary
const writtenRows = rows.filter(r => r.exitKind === 'written');
const flipRows = rows.filter(r => r.exitKind === 'flip');
const bestOverall = [...rows].sort((a, b) => b.metrics.cum - a.metrics.cum)[0];
const bestWritten = [...writtenRows].sort((a, b) => b.metrics.cum - a.metrics.cum)[0];
const bestFlip = [...flipRows].sort((a, b) => b.metrics.cum - a.metrics.cum)[0];
const bestSharpeWritten = [...writtenRows].sort((a, b) => b.metrics.sharpe - a.metrics.sharpe)[0];
const bestSharpeFlip = [...flipRows].sort((a, b) => b.metrics.sharpe - a.metrics.sharpe)[0];
const median = a => { const s = [...a].sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return +(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2).toFixed(1); };
const deltas = Object.values(paths).map(p => p.deltaBestFlipVsWritten);
const flipCountWins = {};
for (const p of Object.values(paths)) {
  if (p.bestFlip) flipCountWins[p.bestFlip] = (flipCountWins[p.bestFlip] || 0) + 1;
}
const summary = {
  paths: Object.keys(paths).length,
  rows: rows.length,
  writtenRows: writtenRows.length,
  flipRows: flipRows.length,
  bestOverall: { path: bestOverall.path, exit: bestOverall.exitLabel, metrics: bestOverall.metrics },
  bestWritten: { path: bestWritten.path, metrics: bestWritten.metrics },
  bestFlip: { path: bestFlip.path, exit: bestFlip.exitLabel, metrics: bestFlip.metrics },
  bestSharpeWritten: { path: bestSharpeWritten.path, metrics: bestSharpeWritten.metrics },
  bestSharpeFlip: { path: bestSharpeFlip.path, exit: bestSharpeFlip.exitLabel, metrics: bestSharpeFlip.metrics },
  improvedPaths: deltas.filter(d => d > 0).length,
  worsenedPaths: deltas.filter(d => d < 0).length,
  samePaths: deltas.filter(d => Math.abs(d) < 0.05).length,
  medianDelta: median(deltas),
  bestFlipCountFrequency: flipCountWins,
  bestFlipPerPath: Object.fromEntries(Object.entries(paths).map(([n, p]) => [n, { bestFlip: p.bestFlip, cum: p.bestFlipCum, writtenCum: p.written.metrics.cum, delta: p.deltaBestFlipVsWritten }])),
};

const report = {
  study: 'بند 48 — خروج «قلب N» على الـ48 مسار',
  generatedAt: new Date().toISOString(),
  dataLastDate: ctx.cal[ctx.G - 1],
  universe: { stocks: ctx.stocks.length, prepped: ctx.prepped.length, watchlist: 275, liquidityFloorEgp: 250000, liquidityWindowSessions: 60 },
  settings: {
    feePct: 0.0018, feeFlat: 2, slippagePct: 0.5, tickGrid: '0.01 >= 2 EGP, 0.001 < 2 EGP', wholeShares: true,
    liqCapOfADV: 0.05, execution: 'signal at close; entry/exit at next session close with slippage; zero-volume bars are untradeable',
    armSim: 'same as groups.mjs armSim: base 10 slots; حماية adds EGX100 brake (200 SMA, 5 sessions, 2%); ترتيب 12 slots rank prof',
    writtenExit: 'G01..G11b (non-k): variant 16 + 25% trailing (engine written exit); k twins: variant 7 rule any (any key flat)',
    flipExit: 'measure.mjs variant 10, kExit = c: exit next session close after >= c of the path keys are flat (state != 1)',
  },
  paths,
  rows,
  summary,
};
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');

// ---- markdown (one table, rows per path x exit)
const f = (x, digits = 1) => x == null ? '—' : `${x.toFixed(digits)}%`;
const n = (x, digits = 2) => x == null ? '—' : x.toFixed(digits);
const signed = x => x == null ? '—' : `${x >= 0 ? '+' : ''}${x.toFixed(1)}%`;
const L = [];
L.push('# بند 48 — خروج «قلب N» على الـ48 مسار');
L.push('');
L.push(`آخر بيانات: ${report.dataLastDate} · الكون: ${ctx.stocks.length} سهم (${ctx.prepped.length} عندهم تاريخ كفاية للمحرك) — قائمة الـ275، فلتر السيولة متوسط 60 جلسة ≥ 250,000 جنيه على كل دخول · التكاليف: عمولة 0.18% + 2 جنيه لكل أمر، انزلاق 0.5%، شبكة تيك EGX (0.01 فوق 2 جنيه و0.001 تحته)، أسهم كاملة، سقف 5% من متوسط التداول اليومي.`);
L.push('');
L.push('**الخروج المكتوب:** نفس إعداد كل مسار في المحرك (`variant: 16` + وقف 25% للـG01..G11b، و`variant: 7` بقاعدة `any` للنسخ k). **قلب N:** `variant: 10` الموجود في `measure.mjs` مع `kExit = N`: الخروج عند إغلاق الجلسة اللي بعد أول جلسة يبقى فيها عدد N من مفاتيح المسار نفسه مش 1. الصفوف = 48 مسار × (صف مكتوب + صف لكل عدد قلب من 1 لحد عدد مكونات المسار) = **' + rows.length + ' صف**. مفيش أي تغيير في الـ48 المنشورين ولا G49 ولا G50 ولا الورقي ولا الموقع.');
L.push('');
L.push('## أهم النتايج');
L.push('');
L.push(`- أحسن صف بشكل عام: **${bestOverall.path}** — ${bestOverall.exitLabel}: عائد ${f(bestOverall.metrics.cum)}، CAGR ${f(bestOverall.metrics.cagr, 2)}، أقصى هبوط ${f(bestOverall.metrics.dd)}، Sharpe ${n(bestOverall.metrics.sharpe)}، ${bestOverall.metrics.trades} صفقة، فوز ${f(bestOverall.metrics.winRate)}، تعرض ${bestOverall.metrics.exposure}%.`);
L.push(`- أحسن خروج مكتوب: **${bestWritten.path}** — عائد ${f(bestWritten.metrics.cum)}، CAGR ${f(bestWritten.metrics.cagr, 2)}، أقصى هبوط ${f(bestWritten.metrics.dd)}، Sharpe ${n(bestWritten.metrics.sharpe)}.`);
L.push(`- أحسن صف من صفوف القلب: **${bestFlip.path}** — ${bestFlip.exitLabel}: عائد ${f(bestFlip.metrics.cum)}، CAGR ${f(bestFlip.metrics.cagr, 2)}، أقصى هبوط ${f(bestFlip.metrics.dd)}، Sharpe ${n(bestFlip.metrics.sharpe)}.`);
L.push(`- مقارنة أفضل عدد قلب بالخروج المكتوب لكل مسار: تحسّن في ${summary.improvedPaths} مسار، اتدهور في ${summary.worsenedPaths}، بدون فرق في ${summary.samePaths}، ووسيط الفرق ${signed(summary.medianDelta)}.`);
L.push(`- أحسن Sharpe مكتوب: ${bestSharpeWritten.path} (${n(bestSharpeWritten.metrics.sharpe)}). أحسن Sharpe قلب: ${bestSharpeFlip.path} ${bestSharpeFlip.exitLabel} (${n(bestSharpeFlip.metrics.sharpe)}).`);
L.push('');
L.push('## الجدول الكامل');
L.push('');
L.push('| المسار | الخروج | عدد المكونات | العائد الكلي | CAGR | أقصى هبوط | Sharpe | الصفقات | نسبة الفوز | التعرض | عائد 2026 | الفرق عن المكتوب |');
L.push('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const r of rows) {
  const m = r.metrics;
  L.push(`| ${r.path} | ${r.exitLabel} | ${r.components} | ${f(m.cum)} | ${f(m.cagr, 2)} | ${f(m.dd)} | ${n(m.sharpe)} | ${m.trades} | ${f(m.winRate)} | ${m.exposure}% | ${f(m.ret2026)} | ${r.exitKind === 'written' ? '—' : signed(r.deltaCumVsWritten)} |`);
}
L.push('');
fs.writeFileSync(OUT_MD, L.join('\n'));
console.log(`wrote ${OUT_MD} | ${OUT_JSON} | paths ${summary.paths} | rows ${summary.rows} | ${((Date.now() - t0) / 1000).toFixed(1)}s`);
