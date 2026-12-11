// تجميع مدخلات وضع csv: أسعار + أحداث شركات. يستخدمه التشغيل والتقارير.
import path from 'node:path';
import { exists, readText, writeAtomic } from './io.mjs';
import { parseAnyPriceCsv, dateFromFilename } from './formats.mjs';
import { readActionsFile, listCsvFiles, mergePriceRows } from './modes/common.mjs';

export function loadCsvInputs({ config, paths, options = {} }) {
  const warnings = [];
  const sources = [];
  const rel = (f) => {
    const r = path.relative(paths.root, f);
    return r && !r.startsWith('..') ? r : path.basename(f);
  };

  if (options.file) {
    const file = path.resolve(String(options.file));
    sources.push({ file, date: options.date || dateFromFilename(file) });
  } else {
    if (exists(paths.prices)) {
      sources.push({ file: paths.prices, date: options.date || dateFromFilename(paths.prices) });
    }
    for (const f of listCsvFiles(paths.snapshots)) {
      sources.push({ file: f, date: dateFromFilename(f) || options.date || null });
    }
  }

  if (!sources.length) {
    throw new Error('لا يوجد ملف أسعار. ضع data/prices.csv أو ملف تصدير في data/snapshots/ بالاسم watchlist_DDMMYYYY.csv.');
  }

  const parsed = [];
  for (const src of sources) {
    const label = rel(src.file);
    const text = readText(src.file);
    if (text === null) {
      warnings.push('ملف غير موجود: ' + label);
      continue;
    }
    try {
      const result = parseAnyPriceCsv(text, { date: src.date, label });
      warnings.push(...result.warnings);
      parsed.push({ ...result, file: src.file });
    } catch (err) {
      // ملف تالف لا يوقف التشغيل: تحذير واضح ونكمل ببقية الملفات
      warnings.push(err.message);
    }
  }

  if (!parsed.length) throw new Error('كل ملفات الأسعار غير صالحة. بقيت آخر مخرجات كما هي.');

  const priceRows = mergePriceRows(parsed.map((p) => p.rows));

  // تغطية كل جلسة: لو لقطة يوم ناقصة أسهم، نحذر فقط — لا نحذف السهم من التاريخ
  const tickersByDate = new Map();
  for (const r of priceRows) {
    if (!tickersByDate.has(r.date)) tickersByDate.set(r.date, new Set());
    tickersByDate.get(r.date).add(r.ticker);
  }
  const dates = [...tickersByDate.keys()].sort();
  const known = new Set();
  for (const d of dates) {
    const here = tickersByDate.get(d);
    if (known.size) {
      const missing = [...known].filter((t) => !here.has(t));
      if (missing.length) {
        warnings.push(
          'جلسة ' + d + ': ناقص ' + missing.length + ' سهم عن الجلسات السابقة (مثال: ' +
            missing.slice(0, 5).join(', ') + ') — تم الاحتفاظ بها في التاريخ'
        );
      }
    }
    for (const t of here) known.add(t);
  }

  const actionRows = readActionsFile(paths.actions, warnings);

  // سجل تراكمي دائم: يوم بعد يوم، ولا يُحذف منه أي سهم
  if (options.writeHistory !== false && priceRows.length) {
    const historyFile = path.join(path.dirname(paths.prices), 'prices-history.csv');
    const csv =
      'date,ticker,open,high,low,close,volume,value\n' +
      priceRows
        .map((r) =>
          [r.date, r.ticker, r.open, r.high, r.low, r.close, r.volume === null ? '' : r.volume, r.value === null ? '' : r.value].join(',')
        )
        .join('\n') +
      '\n';
    try {
      writeAtomic(historyFile, csv);
    } catch (err) {
      warnings.push('لم يُكتب السجل التراكمي: ' + err.message);
    }
  }

  return {
    priceRows,
    actionRows,
    warnings,
    meta: {
      source: parsed.map((p) => rel(p.file)).join(', '),
      formats: [...new Set(parsed.map((p) => p.format))],
      offline: true
    }
  };
}
