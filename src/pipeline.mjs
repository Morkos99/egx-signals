// بناء التقرير الموحّد + كتابته ذريًا. نفس الشكل في كل الأوضاع.
import path from 'node:path';
import crypto from 'node:crypto';
import { writeJsonAtomic, readJson, ensureDir } from './io.mjs';
import { prepareUniverse, computeGroups, simulate } from './engine.mjs';

function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') + '}';
}

export function signatureOf(report) {
  return crypto
    .createHash('sha256')
    .update(
      stableStringify({
        lastSession: report.lastSession,
        groups: report.groups.map((g) => ({ key: g.key, entries: g.entries, exits: g.exits })),
        positions: report.positions,
        capital: report.capital,
        counts: { tickers: report.counts.tickers, entries: report.counts.entries, exits: report.counts.exits }
      })
    )
    .digest('hex')
    .slice(0, 16);
}

/**
 * يشغّل المحرك كامل ويكتب المخرجات.
 * يرمي خطأ لو البيانات غير صالحة (المستدعي يحفظ آخر مخرجات).
 */
export function runPipeline({ config, paths, mode, priceRows, actionRows, warnings = [], meta = {} }) {
  if (!priceRows || priceRows.length === 0) {
    throw new Error('لا توجد أسعار صالحة لتشغيل المحرك.');
  }

  const universe = prepareUniverse({ priceRows, actionRows, config });
  const groupsResult = computeGroups({ config, universe });
  const allWarnings = [...warnings, ...universe.warnings, ...groupsResult.warnings];

  const sim = simulate({ config, universe, groups: groupsResult.groups, warnings: allWarnings });
  const last = sim.lastSession;

  const closeOf = (ticker) => {
    const s = universe.tickers.get(ticker);
    if (!s) return null;
    const i = s.indexByDate.get(last);
    return i === undefined ? null : s.close[i];
  };

  const byGroup = new Map(groupsResult.groups.map((g) => [g.key, { key: g.key, enabled: g.enabled, keys: g.keys, exitRule: g.exitRule, entries: [], exits: [] }]));
  for (const o of sim.pendingEntries) {
    const g = byGroup.get(o.groupKey);
    if (!g) continue;
    g.entries.push({
      ticker: o.ticker,
      refPrice: closeOf(o.ticker),
      signalDate: o.signalDate,
      execute: 'إغلاق الجلسة التالية',
      indicators: o.indicators || {}
    });
  }
  for (const o of sim.pendingExits) {
    const g = byGroup.get(o.groupKey || o.group || '—');
    if (!g) continue;
    g.exits.push({
      ticker: o.ticker,
      reason: o.reason,
      refPrice: closeOf(o.ticker),
      signalDate: o.signalDate,
      execute: 'إغلاق الجلسة التالية'
    });
  }

  const groups = [...byGroup.values()];
  const entryCount = groups.reduce((a, g) => a + g.entries.length, 0);
  const exitCount = groups.reduce((a, g) => a + g.exits.length, 0);

  const report = {
    schema: 1,
    mode,
    generatedAt: new Date().toISOString(),
    lastSession: last,
    executionRule: 'كل أمر يُنفَّذ على إغلاق الجلسة التالية للإشارة',
    source: meta.source || null,
    tickers: universe.tickers.size,
    counts: {
      tickers: universe.tickers.size,
      entries: entryCount,
      exits: exitCount,
      positions: sim.positions.length,
      warnings: sim.warnings.length
    },
    capital: {
      start: config.capital,
      end: sim.equity,
      cash: sim.cash,
      returnPct: Number((((sim.equity - config.capital) / config.capital) * 100).toFixed(2))
    },
    warnings: [...new Set(sim.warnings)],
    groups,
    positions: sim.positions,
    executed: sim.executed.filter((e) => e.date === last),
    stats: {
      closedTrades: sim.trades.length,
      wins: sim.trades.filter((t) => t.pnl > 0).length,
      realizedPnl: Number(sim.trades.reduce((a, t) => a + t.pnl, 0).toFixed(2))
    },
    meta
  };
  report.signature = signatureOf(report);

  ensureDir(paths.outDir);
  writeJsonAtomic(path.join(paths.outDir, 'signals-' + last + '.json'), report);
  writeJsonAtomic(paths.latest, report);
  return report;
}

/** يقرأ آخر تقرير سليم (للتحقق وعدم الكتابة فوقه بملف فاضي). */
export function readLatest(paths) {
  return readJson(paths.latest, null);
}
