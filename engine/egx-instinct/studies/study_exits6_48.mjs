// بند 49 — تجربة الـ6 خروج على الـ48 مسار (المتاح فعليًا: 5 من 6).
// Study only: does not change the 48 published numbers, G49, G50, the paper account or docs/.
//
// The 6 sheet exits: flipany, flip2, be15t15, atr2, atr3, psar.
// psar is NOT measured: no executable definition exists in our engine / from Merqus, and we do not
// invent one. The 5 measured exits use existing engine variants:
//   flipany  = variant 10, kExit 1 (exit next close after >= 1 key is flat)
//   flip2    = variant 10, kExit 2 (exit next close after >= 2 keys are flat)
//   be15t15  = variant 0 (lib.mjs exitsFor index 0)
//   atr2     = variant 1 (lib.mjs exitsFor index 1)
//   atr3     = variant 2 (lib.mjs exitsFor index 2)
//
// Same 48 paths, same 275-name live universe with the 60-session 250,000 EGP liquidity floor per entry,
// same costs 0.18% + 2 EGP, slippage 0.5%, EGX tick grid, whole shares, 5% ADV cap, corporate actions,
// signal on close and execution on next close.
// Usage: node engine/egx-instinct/studies/study_exits6_48.mjs
import fs from 'fs';
import path from 'path';
import { loadUniverse, tradesFor, simulate, metrics } from '../packtest/pk/src/combo/measure.mjs';
import { K, SUFFIX, armSim, loadLiveUniverse } from '../packtest/pk/src/combo/groups.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const COMBO = path.resolve(import.meta.dirname, '..', 'packtest', 'pk', 'src', 'combo');
const STATE_DIR = path.join(COMBO, 'state_cache');
const OUT_DIR = path.join(ROOT, 'reports');
const OUT_JSON = path.join(OUT_DIR, 'exits6-48.json');
const OUT_MD = path.join(OUT_DIR, 'exits6-48.md');

const KEYS = [...new Set(Object.values(K).flat())];
const ctx = await loadLiveUniverse(loadUniverse);
const names = [];
for (const base of Object.keys(K)) for (const arm of ['base', 'h', 'p']) names.push({ base, arm, name: base + SUFFIX[arm] });

// Build state files these 48 paths need, in the exact ctx.prepped order that getState reads.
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
  return {
    cum: +m.cum.toFixed(1),
    cagr: +m.geo.toFixed(2),
    dd: +m.dd.toFixed(1),
    sharpe: +sharpeOf(sim).toFixed(2),
    trades: m.trades,
    winRate: +m.winRate.toFixed(1),
    exposure: +m.avgExposure.toFixed(0),
  };
}

function writtenTrades(base, keys) {
  const kMode = base.endsWith('k');
  return tradesFor(ctx, {
    keys, exitKeys: keys, limitUp: 0.195,
    variant: kMode ? 7 : 16, rule: kMode ? 'any' : 'all', trailPct: 0.25,
  });
}

// الخروج المكتوب أولًا ثم الخمسة المتاحين بالترتيب المطلوب.
const EXIT_DEFS = [
  { key: 'written', label: 'الخروج المكتوب', kind: 'written' },
  { key: 'flipany', label: 'flipany — قلب أي مكوّن', kind: 'flip', opts: { variant: 10, kExit: 1 } },
  { key: 'flip2', label: 'flip2 — قلب مكوّنين', kind: 'flip', opts: { variant: 10, kExit: 2 } },
  { key: 'be15t15', label: 'be15t15 — BE 15/15', kind: 'mech', opts: { variant: 0 } },
  { key: 'atr2', label: 'atr2 — ATR x2', kind: 'mech', opts: { variant: 1 } },
  { key: 'atr3', label: 'atr3 — ATR x3', kind: 'mech', opts: { variant: 2 } },
];
const NOT_MEASURED = [{
  key: 'psar',
  reason: 'الخروج السادس psar مش موجود كتعريف تنفيذي في المحرك ولا وصله تعريف من مرقس؛ ممنوع اختراع تعريف، فمش مقاس في هذا التقرير.',
}];

const paths = {};
const rows = [];
const t0 = Date.now();
for (const { base, arm, name } of names) {
  const keys = K[base];
  const simOpts = armSim(arm);
  const pathRows = [];
  for (const def of EXIT_DEFS) {
    const tr = def.kind === 'written'
      ? writtenTrades(base, keys)
      : tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, ...def.opts });
    const m = score(tr, simOpts);
    const row = {
      path: name, base, arm, keys, components: keys.length,
      exit: def.key, exitLabel: def.label, exitKind: def.kind,
      metrics: m,
    };
    pathRows.push(row);
    rows.push(row);
  }
  const written = pathRows[0];
  for (const row of pathRows) {
    if (row.exitKind !== 'written') row.deltaCumVsWritten = +(row.metrics.cum - written.metrics.cum).toFixed(1);
  }
  const bestRow = [...pathRows].sort((a, b) => b.metrics.cum - a.metrics.cum)[0];
  paths[name] = {
    base, arm, keys, components: keys.length, simOpts,
    written, rows: pathRows,
    bestRow: { exit: bestRow.exit, exitLabel: bestRow.exitLabel, metrics: bestRow.metrics },
    bestOverallRow: { exit: bestRow.exit, exitLabel: bestRow.exitLabel, metrics: bestRow.metrics },
  };
  console.log(name.padEnd(10), `written ${String(written.metrics.cum).padStart(8)}% | ` +
    pathRows.slice(1).map(r => `${r.exit} ${String(r.metrics.cum).padStart(8)}%`).join(' | '));
}

// ---- summary
const med = arr => { const s = [...arr].sort((a, b) => a - b); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const mean = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
const r1 = x => x == null ? null : +x.toFixed(1);
const r2 = x => x == null ? null : +x.toFixed(2);

const exitAgg = {};
for (const def of EXIT_DEFS) {
  const rs = rows.filter(r => r.exit === def.key);
  const vsWritten = def.key === 'written' ? [] : rs.map(r => {
    const w = rows.find(x => x.path === r.path && x.exit === 'written');
    return r.metrics.cum - w.metrics.cum;
  });
  exitAgg[def.key] = {
    key: def.key, label: def.label, kind: def.kind, rows: rs.length,
    meanCum: r1(mean(rs.map(r => r.metrics.cum))),
    medianCum: r1(med(rs.map(r => r.metrics.cum))),
    meanCagr: r2(mean(rs.map(r => r.metrics.cagr))),
    meanDd: r1(mean(rs.map(r => r.metrics.dd))),
    meanSharpe: r2(mean(rs.map(r => r.metrics.sharpe))),
    meanTrades: r1(mean(rs.map(r => r.metrics.trades))),
    meanWinRate: r1(mean(rs.map(r => r.metrics.winRate))),
    meanExposure: r1(mean(rs.map(r => r.metrics.exposure))),
    improvedVsWritten: def.key === 'written' ? null : vsWritten.filter(d => d > 0.05).length,
    worsenedVsWritten: def.key === 'written' ? null : vsWritten.filter(d => d < -0.05).length,
    sameVsWritten: def.key === 'written' ? null : vsWritten.filter(d => Math.abs(d) <= 0.05).length,
    medianDeltaVsWritten: def.key === 'written' ? null : r1(med(vsWritten)),
  };
}
const measuredAgg = Object.values(exitAgg).filter(x => x.key !== 'written');
const bestExitMean = [...measuredAgg].sort((a, b) => b.meanCum - a.meanCum)[0];
const bestExitMedian = [...measuredAgg].sort((a, b) => b.medianCum - a.medianCum)[0];
const bestExitSharpe = [...measuredAgg].sort((a, b) => b.meanSharpe - a.meanSharpe)[0];
const bestOverall = [...rows].sort((a, b) => b.metrics.cum - a.metrics.cum)[0];
const bestWritten = [...rows].filter(r => r.exitKind === 'written').sort((a, b) => b.metrics.cum - a.metrics.cum)[0];
const bestByPath = Object.entries(paths).map(([name, p]) => ({ path: name, ...p.bestRow }))
  .sort((a, b) => b.metrics.cum - a.metrics.cum);

const summary = {
  paths: Object.keys(paths).length,
  rows: rows.length,
  rowsPerPath: EXIT_DEFS.length,
  exitsRequested: ['flipany', 'flip2', 'be15t15', 'atr2', 'atr3', 'psar'],
  exitsMeasured: EXIT_DEFS.slice(1).map(d => d.key),
  exitsNotMeasured: ['psar'],
  bestOverall: { path: bestOverall.path, exit: bestOverall.exit, exitLabel: bestOverall.exitLabel, metrics: bestOverall.metrics },
  bestWritten: { path: bestWritten.path, metrics: bestWritten.metrics },
  bestExitByMeanCum: bestExitMean,
  bestExitByMedianCum: bestExitMedian,
  bestExitByMeanSharpe: bestExitSharpe,
  bestPath: bestByPath[0],
  bestPathTop3: bestByPath.slice(0, 3),
  exitAggregates: exitAgg,
};

const report = {
  study: 'بند 49 — تجربة الـ6 خروج على الـ48 مسار (المقاس: 5 من 6؛ psar غير مقاس)',
  generatedAt: new Date().toISOString(),
  dataLastDate: ctx.cal[ctx.G - 1],
  universe: { stocks: ctx.stocks.length, prepped: ctx.prepped.length, watchlist: 275, liquidityFloorEgp: 250000, liquidityWindowSessions: 60 },
  settings: {
    feePct: 0.0018, feeFlat: 2, slippagePct: 0.5, tickGrid: '0.01 >= 2 EGP, 0.001 < 2 EGP', wholeShares: true,
    liqCapOfADV: 0.05, execution: 'signal at close; entry/exit at next session close with slippage; zero-volume bars are untradeable',
    armSim: 'same as groups.mjs armSim: base 10 slots; حماية adds EGX100 brake (200 SMA, 5 sessions, 2%); ترتيب 12 slots rank prof',
    writtenExit: 'G01..G11b (non-k): variant 16 + 25% trailing (engine written exit); k twins: variant 7 rule any (any key flat)',
    exits: {
      flipany: 'measure.mjs variant 10, kExit 1: exit next session close after >= 1 key is flat',
      flip2: 'measure.mjs variant 10, kExit 2: exit next session close after >= 2 keys are flat',
      be15t15: 'measure.mjs variant 0 / lib.mjs exitsFor[0]: BE 15/15',
      atr2: 'measure.mjs variant 1 / lib.mjs exitsFor[1]: ATR x2',
      atr3: 'measure.mjs variant 2 / lib.mjs exitsFor[2]: ATR x3',
    },
    notMeasured: NOT_MEASURED,
  },
  notMeasured: NOT_MEASURED,
  paths,
  rows,
  summary,
};
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');

// ---- markdown
const f = (x, digits = 1) => x == null ? '—' : `${x.toFixed(digits)}%`;
const n2 = (x, digits = 2) => x == null ? '—' : x.toFixed(digits);
const L = [];
L.push('# بند 49 — تجربة الـ6 خروج على الـ48 مسار');
L.push('');
L.push(`آخر بيانات: ${report.dataLastDate} · الكون: ${ctx.stocks.length} سهم (${ctx.prepped.length} عندهم تاريخ كفاية للمحرك) — قائمة الـ275، فلتر السيولة متوسط 60 جلسة ≥ 250,000 جنيه على كل دخول · التكاليف: عمولة 0.18% + 2 جنيه لكل أمر، انزلاق 0.5%، شبكة تيك EGX (0.01 فوق 2 جنيه و0.001 تحته)، أسهم كاملة، سقف 5% من متوسط التداول اليومي · الإشارة على الإغلاق والتنفيذ على إغلاق الجلسة التالية.`);
L.push('');
L.push('**الخروج المكتوب:** نفس إعداد كل مسار في المحرك (`variant: 16` + وقف 25% للـG01..G11b، و`variant: 7` بقاعدة `any` للنسخ k). **الخمسة المقاسين:** `flipany` = `variant: 10` و`kExit: 1`؛ `flip2` = `variant: 10` و`kExit: 2`؛ `be15t15` = `variant: 0`؛ `atr2` = `variant: 1`؛ `atr3` = `variant: 2` (الثلاثة من `exitsFor` الموجود في `lib.mjs`).');
L.push('');
L.push('**الخروج السادس `psar` غير مقاس:** مفيش تعريف تنفيذي ليه في المحرك، وممنوع اختراع تعريف؛ مش داخل في أي صف أو متوسط. مفيش أي تغيير في الـ48 المنشورين ولا G49 ولا G50 ولا الورقي ولا الموقع.');
L.push('');
L.push(`**عدد الصفوف:** 48 مسار × (الخروج المكتوب + 5 خروج متاح) = **${rows.length} صف**.`);
L.push('');
L.push('## أهم النتايج');
L.push('');
L.push(`- أحسن صف بشكل عام: **${bestOverall.path}** — ${bestOverall.exitLabel}: عائد ${f(bestOverall.metrics.cum)}، CAGR ${f(bestOverall.metrics.cagr, 2)}، أقصى هبوط ${f(bestOverall.metrics.dd)}، Sharpe ${n2(bestOverall.metrics.sharpe)}، ${bestOverall.metrics.trades} صفقة، فوز ${f(bestOverall.metrics.winRate)}، تعرض ${bestOverall.metrics.exposure}%.`);
L.push(`- أحسن مسار (بأحسن صف متاح من الـ6 صفوف بتاعته): **${bestByPath[0].path}** — ${bestByPath[0].exitLabel}، عائد ${f(bestByPath[0].metrics.cum)}.`);
L.push(`- أحسن خروج بمتوسط العائد على الـ48 مسار: **${bestExitMean.key}** — متوسط عائد ${f(bestExitMean.meanCum)}، وسيط ${f(bestExitMean.medianCum)}، متوسط Sharpe ${n2(bestExitMean.meanSharpe)}.`);
L.push(`- أحسن خروج بوسيط العائد: **${bestExitMedian.key}** — وسيط ${f(bestExitMedian.medianCum)}، متوسط ${f(bestExitMedian.meanCum)}.`);
L.push(`- أحسن خروج بمتوسط Sharpe: **${bestExitSharpe.key}** — متوسط Sharpe ${n2(bestExitSharpe.meanSharpe)}، متوسط عائد ${f(bestExitSharpe.meanCum)}.`);
L.push(`- أحسن مسار بخروجه المكتوب: **${bestWritten.path}** — عائد ${f(bestWritten.metrics.cum)}، CAGR ${f(bestWritten.metrics.cagr, 2)}، أقصى هبوط ${f(bestWritten.metrics.dd)}، Sharpe ${n2(bestWritten.metrics.sharpe)}.`);
L.push('');
L.push('## ملخص الخروج على الـ48 مسار');
L.push('');
L.push('| الخروج | متوسط العائد | وسيط العائد | متوسط CAGR | متوسط أقصى هبوط | متوسط Sharpe | متوسط الصفقات | متوسط الفوز | متوسط التعرض | أحسن من المكتوب | أسوأ من المكتوب | نفس المكتوب |');
L.push('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const def of EXIT_DEFS) {
  const a = exitAgg[def.key];
  L.push(`| ${def.key === 'written' ? 'الخروج المكتوب' : '`' + def.key + '`'} | ${f(a.meanCum)} | ${f(a.medianCum)} | ${f(a.meanCagr, 2)} | ${f(a.meanDd)} | ${n2(a.meanSharpe)} | ${a.meanTrades} | ${f(a.meanWinRate)} | ${a.meanExposure}% | ${a.improvedVsWritten == null ? '—' : a.improvedVsWritten} | ${a.worsenedVsWritten == null ? '—' : a.worsenedVsWritten} | ${a.sameVsWritten == null ? '—' : a.sameVsWritten} |`);
}
L.push('');
L.push('> ملاحظة: `psar` مش في الجدول لأنه غير مقاس (التعريف ناقص عند مرقس).');
L.push('');
L.push('## الجدول الكامل');
L.push('');
L.push('| المسار | الخروج | عدد المكونات | العائد الكلي | CAGR | أقصى هبوط | Sharpe | الصفقات | نسبة الفوز | التعرض | الفرق عن المكتوب |');
L.push('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const r of rows) {
  const m = r.metrics;
  const label = r.exit === 'written' ? 'الخروج المكتوب' : '`' + r.exit + '`';
  const delta = r.exitKind === 'written' ? '—' : `${r.deltaCumVsWritten >= 0 ? '+' : ''}${r.deltaCumVsWritten.toFixed(1)}%`;
  L.push(`| ${r.path} | ${label} | ${r.components} | ${f(m.cum)} | ${f(m.cagr, 2)} | ${f(m.dd)} | ${n2(m.sharpe)} | ${m.trades} | ${f(m.winRate)} | ${m.exposure}% | ${delta} |`);
}
L.push('');
fs.writeFileSync(OUT_MD, L.join('\n'));
console.log(`wrote ${OUT_MD} | ${OUT_JSON} | paths ${summary.paths} | rows ${summary.rows} | ${((Date.now() - t0) / 1000).toFixed(1)}s`);
