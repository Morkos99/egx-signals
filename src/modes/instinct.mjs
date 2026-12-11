// وضع Instinct: يستقبل إشارات إنستنكت جاهزة ويقارنها بإشاراتنا. لا شبكة إطلاقًا.
// يبقى يقبل ملفات أسعار بنفس الصيغة (للمقارنة الحسابية وتكافؤ الأوضاع).
import path from 'node:path';
import { runPipeline, readLatest } from '../pipeline.mjs';
import { writeJsonAtomic } from '../io.mjs';
import { loadCsvInputs } from '../inputs.mjs';
import { listCsvFiles, readPricesFile, mergePriceRows } from './common.mjs';
import { readText } from '../io.mjs';
import { isSignalFile, parseSignalFile } from '../signals.mjs';
import { computeOurSignalsForDate, compareSignals } from '../compare.mjs';
import { readActionsFile } from './common.mjs';

function latestSignalDate(rows) {
  return rows.map((r) => r.date).sort().pop();
}

function compareMode({ config, paths, options, signalFiles }) {
  const warnings = [];
  const allRows = [];
  for (const f of signalFiles) {
    const label = path.basename(f);
    const text = readText(f);
    if (text === null) {
      warnings.push('ملف غير موجود: ' + label);
      continue;
    }
    try {
      const parsed = parseSignalFile(text, { label, date: options.date || null });
      warnings.push(...parsed.warnings);
      allRows.push(...parsed.rows);
    } catch (err) {
      warnings.push(err.message);
    }
  }
  if (!allRows.length) {
    const err = new Error('لا توجد إشارات صالحة في ' + config.data.instinctSignalsDir + ' — بقيت آخر مخرجات كما هي.');
    err.keepOutputs = true;
    throw err;
  }

  const session = options.date || latestSignalDate(allRows);
  const theirRows = allRows.filter((r) => r.date === session);
  if (!theirRows.length) {
    const err = new Error('ملفات إنستنكت لا تحتوي إشارات بتاريخ ' + session + '.');
    err.keepOutputs = true;
    throw err;
  }

  // إشاراتنا: من بيانات الأسعار المحلية إن وُجدت
  let mine = null;
  let inputs = null;
  try {
    inputs = loadCsvInputs({ config, paths, options: {} });
    mine = computeOurSignalsForDate({ config, priceRows: inputs.priceRows, actionRows: inputs.actionRows, date: session });
    if (!mine) warnings.push('لا توجد جلسة عندنا بتاريخ ' + session + ' — المقارنة الجزئية بالتقرير السابق فقط.');
  } catch (err) {
    warnings.push('لا توجد بيانات أسعار محلية للمقارنة: ' + err.message);
  }

  const result = compareSignals({ theirRows, mine, simWarnings: mine ? mine.warnings : [] });
  const comparison = {
    session,
    generatedAt: new Date().toISOString(),
    source: signalFiles.map((f) => path.basename(f)),
    oursFrom: mine ? 'نفس المحرك على بياناتنا المحلية' : 'لا بيانات',
    ...result,
    warnings: [...new Set([...warnings, ...(mine ? mine.warnings : [])])]
  };

  writeJsonAtomic(path.join(paths.outDir, 'compare-' + session + '.json'), comparison);
  writeJsonAtomic(path.join(paths.outDir, 'latest-compare.json'), comparison);

  const report = {
    lastSession: session,
    counts: {
      tickers: mine ? mine.tickers : 0,
      entries: result.summary.agree,
      exits: result.summary.disagree
    },
    warnings: comparison.warnings
  };

  // ملخص قصير في الطرفية
  const lines = [];
  lines.push('مقارنة ' + session + ': اتفاق ' + result.summary.agree + ' | اختلاف ' + result.summary.disagree +
    ' | عندهم فقط ' + result.summary.onlyTheirs + ' | عندنا فقط ' + result.summary.onlyOurs);
  for (const d of result.disagree.slice(0, 5)) {
    lines.push('  اختلاف: ' + d.group + ' ' + d.ticker + ' — عندهم ' + sideArabic(d.theirSide) + ' / عندنا ' + sideArabic(d.ourSide));
  }
  for (const o of result.onlyTheirs.slice(0, 5)) {
    lines.push('  عندهم فقط: ' + o.group + ' ' + o.ticker + ' ' + sideArabic(o.side) + ' — ' + o.reason);
  }
  process.stdout.write(lines.join('\n') + '\n');

  return {
    report,
    warnings: comparison.warnings,
    comparison,
    keepOutputs: true,
    note: 'مقارنة: اتفاق ' + result.summary.agree + ' / اختلاف ' + (result.summary.disagree + result.summary.onlyTheirs)
  };
}

function sideArabic(s) {
  return s === 'entry' ? 'دخول' : s === 'exit' ? 'خروج' : s;
}

export function runInstinctMode({ config, paths, options = {} }) {
  const signalFiles = listCsvFiles(paths.instinctSignals || path.join(paths.root, 'data/instinct-signals')).filter((f) => {
    const text = readText(f);
    return text !== null && isSignalFile(text);
  });
  if (signalFiles.length) {
    return compareMode({ config, paths, options, signalFiles });
  }

  // المسار القديم: ملفات أسعار بنفس صيغة prices.csv
  const warnings = [];
  const files = listCsvFiles(paths.instinctDir);
  if (files.length === 0) {
    const err = new Error(
      'لا يوجد أي ملف في data/instinct أو data/instinct-signals. لم يُلمس أي ملف مخرج قديم.'
    );
    err.keepOutputs = true;
    throw err;
  }

  const all = [];
  for (const f of files) {
    const rows = readPricesFile(f, warnings, path.basename(f));
    if (rows) all.push(rows);
    else warnings.push('ملف instinct غير صالح: ' + path.basename(f));
  }
  if (all.length === 0) {
    const err = new Error('كل ملفات data/instinct غير صالحة. بقيت آخر مخرجات كما هي.');
    err.keepOutputs = true;
    throw err;
  }

  const priceRows = mergePriceRows(all);
  const actionRows = readActionsFile(paths.actions, warnings);
  const report = runPipeline({
    config,
    paths,
    mode: 'instinct',
    priceRows,
    actionRows,
    warnings,
    meta: { source: 'data/instinct (' + files.length + ' ملف)', offline: true }
  });
  const last = readLatest(paths);
  return { report, warnings, previous: last };
}
