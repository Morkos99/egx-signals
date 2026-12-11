// صيغ الملفات المدعومة: صيغتنا (date,ticker,...) وتصدير TradingView العربي.
import { splitLine, parsePricesCsv } from './csv.mjs';

const CANONICAL = ['date', 'ticker', 'open', 'high', 'low', 'close', 'volume', 'value'];

// مرادفات الأعمدة: العربية أولًا (تصدير منصة مصر) ثم الإنجليزية
const ALIASES = {
  ticker: ['الرمز', 'رمز السهم', 'رمز', 'symbol', 'ticker'],
  close: ['آخر سعر', 'اخر سعر', 'last price', 'last', 'close'],
  open: ['سعر الفتح', 'فتح', 'open'],
  high: ['عالي', 'أعلى', 'اعلى', 'high'],
  low: ['منخفض', 'أدنى', 'ادنى', 'low'],
  volume: ['الحجم', 'volume', 'vol'],
  prev: ['سابق', 'السابق', 'prev close', 'previous close', 'prev'],
  name: ['اسم', 'الاسم', 'name']
};

export function normalizeHeader(s) {
  return String(s).replace(/^\uFEFF/, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

/** يكتشف صيغة ملف الأسعار من سطر العناوين. */
export function detectPriceFormat(text) {
  const first = String(text || '').split(/\r?\n/).find((l) => l.trim());
  if (!first) return 'unknown';
  const cols = splitLine(first).map(normalizeHeader);
  if (CANONICAL.every((c) => cols.includes(c))) return 'canonical';
  const has = (key) => ALIASES[key].some((a) => cols.includes(normalizeHeader(a)));
  if (has('ticker') && (has('close') || has('open'))) return 'tradingview';
  return 'unknown';
}

/** رقم عربي/منسق: فواصل آلاف، +، %، "--" و "-" تصبح null (فاضية لا صفر). */
export function parseLooseNumber(value) {
  if (value === null || value === undefined) return null;
  let s = String(value).replace(/^\uFEFF/, '').trim();
  if (!s) return null;
  if (/^(-|--|—|–|n\/?a|nan)$/i.test(s)) return null;
  s = s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  s = s.replace(/,/g, '').replace(/%/g, '').replace(/\s/g, '').replace(/\+/g, '');
  if (s === '' || s === '-') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function isIsoDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** تاريخ من اسم الملف: ..._07122026.csv (يوم/شهر/سنة) أو 2026-12-07. */
export function dateFromFilename(name) {
  const base = String(name || '').split(/[\\/]/).pop() || '';
  let m = base.match(/(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})/);
  if (m) {
    const iso = m[1] + '-' + m[2] + '-' + m[3];
    if (isIsoDate(iso)) return iso;
  }
  m = base.match(/(\d{2})(\d{2})(20\d{2})/);
  if (m) {
    const iso = m[3] + '-' + m[2] + '-' + m[1];
    if (isIsoDate(iso)) return iso;
  }
  return null;
}

/** "MLIC.CA" → "MLIC" */
export function normalizeTicker(raw) {
  return String(raw || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toUpperCase()
    .replace(/\.CA$/, '')
    .replace(/\s+/g, '');
}

function headerMap(cells) {
  const map = new Map();
  cells.forEach((c, i) => map.set(normalizeHeader(c), i));
  return (key) => {
    for (const alias of ALIASES[key] || []) {
      const i = map.get(normalizeHeader(alias));
      if (i !== undefined) return i;
    }
    return undefined;
  };
}

/**
 * يحلل تصدير TradingView العربي (أعمدة: الرمز، سعر الفتح، عالي، منخفض، آخر سعر، الحجم).
 * التاريخ ليس داخل الملف: من اسم الملف أو من --date.
 */
export function parseTradingViewCsv(text, { date = null, label = 'watchlist.csv' } = {}) {
  const warnings = [];
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/);
  if (!lines.length || !lines[0].trim()) throw new Error(label + ': الملف فاضي.');

  const idx = headerMap(splitLine(lines[0]));
  const iTicker = idx('ticker');
  const iClose = idx('close');
  const iOpen = idx('open');
  const iHigh = idx('high');
  const iLow = idx('low');
  const iVolume = idx('volume');
  const iName = idx('name');

  if (iTicker === undefined || iClose === undefined) {
    throw new Error(label + ': صيغة TradingView تحتاج عمودي "الرمز" و"آخر سعر".');
  }

  const sessionDate = date || dateFromFilename(label);
  if (!sessionDate || !isIsoDate(sessionDate)) {
    throw new Error(
      label +
        ': لا يوجد تاريخ للجلسة. ضع التاريخ في اسم الملف (مثل watchlist_07122026.csv = 07/12/2026) أو استخدم --date=YYYY-MM-DD.'
    );
  }

  const rows = [];
  const byTicker = new Map();
  let bad = 0;
  let missingVolume = 0;
  const missingVolumeSamples = [];

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const cells = splitLine(lines[i]);
    const ticker = normalizeTicker(cells[iTicker]);
    if (!ticker || !/^[A-Z0-9.\-]{1,16}$/.test(ticker)) {
      bad++;
      continue;
    }
    const close = parseLooseNumber(cells[iClose]);
    if (close === null || close <= 0) {
      bad++;
      continue;
    }
    const openRaw = iOpen === undefined ? null : parseLooseNumber(cells[iOpen]);
    const highRaw = iHigh === undefined ? null : parseLooseNumber(cells[iHigh]);
    const lowRaw = iLow === undefined ? null : parseLooseNumber(cells[iLow]);
    const open = openRaw !== null && openRaw > 0 ? openRaw : close;
    let high = highRaw !== null && highRaw > 0 ? highRaw : Math.max(open, close);
    let low = lowRaw !== null && lowRaw > 0 ? lowRaw : Math.min(open, close);
    high = Math.max(high, open, close);
    low = Math.min(low, open, close);

    // الحجم: لا نخترع صفرًا. لو ناقص يبقى null مع تحذير.
    const volumeRaw = iVolume === undefined ? null : parseLooseNumber(cells[iVolume]);
    const volume = volumeRaw !== null && volumeRaw >= 0 ? volumeRaw : null;
    if (volume === null) {
      missingVolume++;
      if (missingVolumeSamples.length < 5) missingVolumeSamples.push(ticker + (iName !== undefined ? ' (' + String(cells[iName]).slice(0, 20) + ')' : ''));
    }

    const row = {
      date: sessionDate,
      ticker,
      open,
      high,
      low,
      close,
      volume,
      // قيمة التداول غير موجودة في ملف TradingView: تقدير = آخر سعر × الحجم
      value: volume === null ? null : Number((close * volume).toFixed(2))
    };
    if (byTicker.has(ticker)) {
      rows[byTicker.get(ticker)] = row;
      warnings.push(label + ': رمز مكرر استُبدل: ' + ticker);
    } else {
      byTicker.set(ticker, rows.length);
      rows.push(row);
    }
  }

  if (bad) warnings.push(label + ': تم تجاهل ' + bad + ' سطر بدون رمز أو سعر صالح');
  if (missingVolume) {
    warnings.push(
      label + ': الحجم ناقص في ' + missingVolume + ' سهم (مثال: ' + missingVolumeSamples.join(', ') + ') — تُركت فاضية بدون تقدير صفر'
    );
  }
  warnings.push(label + ': قيمة التداول غير موجودة في تصدير TradingView — حُسبت تقريبيًا (آخر سعر × الحجم) لمرشّح السيولة');
  if (!rows.length) throw new Error(label + ': لا يوجد أي سهم صالح.');

  return { rows, warnings, sessionDate, format: 'tradingview' };
}

/** يقرأ أي صيغة مدعومة: صيغتنا أو TradingView. */
export function parseAnyPriceCsv(text, { date = null, label = 'prices.csv' } = {}) {
  const format = detectPriceFormat(text);
  if (format === 'canonical') {
    const { rows, warnings } = parsePricesCsv(text, label);
    return { rows, warnings, format, sessionDate: null };
  }
  if (format === 'tradingview') return parseTradingViewCsv(text, { date, label });
  throw new Error(
    label + ': صيغة غير معروفة. المدعوم: (date,ticker,open,high,low,close,volume,value) أو تصدير TradingView العربي (الرمز، آخر سعر، ...).'
  );
}
