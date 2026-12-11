// وضع live: يجلب من مصدرين، يقارن، ويسجّل أي فرق أكبر من قرش.
// لو مصدر فشل: نكمل بالتاني بتحذير. لو الاثنان فشلا: نحافظ على آخر مخرجات.
import path from 'node:path';
import { readText, writeAtomic, readJson } from '../io.mjs';
import { parsePricesCsv } from '../csv.mjs';
import { runPipeline } from '../pipeline.mjs';
import { readActionsFile, mergePriceRows, saveFile, toCsv } from './common.mjs';
import { fetchArabFinance } from '../providers/arabfinance.mjs';
import { fetchEgx } from '../providers/egx.mjs';

function readLiveFixtures(dir) {
  if (!dir) return null;
  const af = readJson(path.join(dir, 'arabfinance.json'), null);
  const egx = readJson(path.join(dir, 'egx.json'), null);
  if (!af && !egx) return null;
  return { af, egx };
}

export async function runLiveMode({ config, paths, options = {} }) {
  const warnings = [];
  let afRows = null;
  let egxRows = null;

  const fixtures = readLiveFixtures(options.fixtures);
  if (fixtures) {
    const { parseArabFinance } = await import('../providers/arabfinance.mjs');
    const { parseEgx } = await import('../providers/egx.mjs');
    if (fixtures.af) afRows = parseArabFinance(fixtures.af);
    if (fixtures.egx) egxRows = parseEgx(fixtures.egx);
    warnings.push('وضع تجريبي (fixtures): لم يُستخدم الإنترنت.');
  } else {
    const results = await Promise.allSettled([fetchArabFinance({ config }), fetchEgx({ config })]);
    if (results[0].status === 'fulfilled') afRows = results[0].value;
    else warnings.push('عرب فاينانس فشل: ' + (results[0].reason && results[0].reason.message));
    if (results[1].status === 'fulfilled') egxRows = results[1].value;
    else warnings.push('بورصة مصر (beta) فشلت: ' + (results[1].reason && results[1].reason.message));

    if (!afRows && !egxRows) {
      const err = new Error('المصدران فشلا. بقيت آخر مخرجات سليمة بدون تغيير.');
      err.keepOutputs = true;
      throw err;
    }
    if (!afRows) warnings.push('تحذير: المصدر الأساسي غير متاح — النتائج من المصدر الثاني فقط.');
    if (!egxRows) warnings.push('تحذير: المصدر الثاني غير متاح — النتائج من المصدر الأساسي فقط.');
  }

  // تاريخ الجلسة: من البيانات نفسها (ما عدا لو محدد صراحة)، وإلا تاريخ اليوم
  const tradeDates = [...(afRows || []), ...(egxRows || [])]
    .map((r) => r.tradeDate)
    .filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  const sessionDate = options.date || (tradeDates.length ? tradeDates[tradeDates.length - 1] : new Date().toISOString().slice(0, 10));

  // مقارنة سهم بسهم + اختيار السعر المستخدم
  const afMap = new Map((afRows || []).map((r) => [r.ticker, r]));
  const egxMap = new Map((egxRows || []).map((r) => [r.ticker, r]));
  const tickers = new Set([...afMap.keys(), ...egxMap.keys()]);
  const compareRows = [];
  const chosen = [];
  let diffs = 0;

  for (const ticker of [...tickers].sort()) {
    const a = afMap.get(ticker);
    const b = egxMap.get(ticker);
    const ac = a ? a.close : null;
    const bc = b ? b.close : null;
    const diff = ac !== null && bc !== null ? Number(Math.abs(ac - bc).toFixed(4)) : null;
    const flagged = diff !== null && diff > 0.01;
    if (flagged) diffs++;
    compareRows.push([sessionDate, ticker, ac ?? '', bc ?? '', diff ?? '', flagged ? 'فرق' : 'متطابق']);
    const base = a || b;
    const src = a || b;
    chosen.push({
      date: sessionDate,
      ticker,
      open: src.open,
      high: src.high,
      low: src.low,
      close: src.close,
      volume: src.volume,
      value: src.value,
      from: a && b ? 'both' : a ? 'arabfinance' : 'egx',
      closeA: ac,
      closeB: bc,
      diff: diff === null ? '' : diff,
      flagged: flagged ? 1 : 0,
      base: base ? base.ticker : null
    });
  }

  if (diffs > 0) {
    warnings.push('فرق سعر أكبر من قرش بين المصدرين في ' + diffs + ' اسم — راجع data/live-' + sessionDate + '.csv');
  }

  // ملف المقارنة: العمودان مكتوبان دايمًا
  saveFile(
    path.join(path.dirname(paths.prices), 'live-' + sessionDate + '.csv'),
    toCsv(['date', 'ticker', 'arabfinance_close', 'egx_close', 'diff', 'status'], compareRows)
  );

  // سجل تاريخي للأسعار المختارة (تراكمي)
  const historyRows = chosen.map((r) => [r.date, r.ticker, r.open, r.high, r.low, r.close, r.volume, r.value]);
  const existingText = readText(paths.liveHistory);
  let existingRows = [];
  if (existingText) {
    try {
      const parsed = parsePricesCsv(existingText, 'data/live-history.csv');
      existingRows = parsed.rows;
      warnings.push(...parsed.warnings);
    } catch (err) {
      warnings.push('سجل live-history غير صالح، سيُستبدل: ' + err.message);
    }
  }
  const newRows = chosen.map((r) => {
    const { from, closeA, closeB, diff, flagged, base, ...row } = r;
    return row;
  });
  const merged = mergePriceRows([existingRows, newRows]);
  const historyCsv =
    'date,ticker,open,high,low,close,volume,value\n' +
    merged
      .map((r) => [r.date, r.ticker, r.open, r.high, r.low, r.close, r.volume, Number(r.value.toFixed(2))].join(','))
      .join('\n') +
    '\n';
  writeAtomic(paths.liveHistory, historyCsv);

  // نستخدم سجل live التاريخي + ملف الأسعار المحلي كقاعدة (لو موجود)
  const baseText = readText(paths.prices);
  let baseRows = [];
  if (baseText) {
    try {
      const parsed = parsePricesCsv(baseText, 'data/prices.csv');
      baseRows = parsed.rows;
    } catch (err) {
      warnings.push('قاعدة prices.csv غير صالحة، تم تجاهلها: ' + err.message);
    }
  }
  const priceRows = mergePriceRows([baseRows, merged]);
  if (priceRows.length === 0) {
    const err = new Error('لا توجد أسعار تاريخية كافية بعد الجلب. بقيت آخر مخرجات.');
    err.keepOutputs = true;
    throw err;
  }

  const actionRows = readActionsFile(paths.actions, warnings);
  if (!actionRows.length) warnings.push('لا يوجد data/actions.csv — لم تُطبَّق أي تجزئة أو توزيعات.');

  const report = runPipeline({
    config,
    paths,
    mode: 'live',
    priceRows,
    actionRows,
    warnings,
    meta: {
      source: 'arabfinance + beta.egx.com.eg',
      liveSession: sessionDate,
      comparedTickers: tickers.size,
      priceDiffs: diffs,
      sources: {
        arabfinance: afRows ? afRows.length : 0,
        egx: egxRows ? egxRows.length : 0
      }
    }
  });
  return { report, warnings };
}
