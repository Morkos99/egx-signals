// محلل CSV بدون مكتبات: يتحقق من الأعمدة، ويتجاهل السطور الغلط ويعدّها.

const PRICE_COLUMNS = ['date', 'ticker', 'open', 'high', 'low', 'close', 'volume', 'value'];
const ACTION_COLUMNS = ['ticker', 'date', 'type', 'factor', 'cash'];
const ACTION_TYPES = new Set(['split', 'rights', 'dividend']);

/** تقسيم سطر CSV مع دعم علامات التنصيص. */
export function splitLine(line) {
  const out = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.map((v) => v.trim());
}

function isDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function num(s) {
  if (s === undefined || s === null) return NaN;
  const clean = String(s).replace(/,/g, '').replace(/\s/g, '');
  if (clean === '') return NaN;
  return Number(clean);
}

function headerIndex(header) {
  const idx = {};
  header.forEach((name, i) => {
    idx[name.toLowerCase().replace(/^\uFEFF/, '').trim()] = i;
  });
  return idx;
}

/** يرجع { rows, warnings } — أو يرمي خطأ لو الأعمدة غلط. */
export function parsePricesCsv(text, label = 'prices.csv') {
  const warnings = [];
  const lines = String(text).split(/\r?\n/);
  if (!lines.length || !lines[0].trim()) {
    throw new Error(label + ': الملف فاضي أو بدون سطر عناوين.');
  }
  const idx = headerIndex(splitLine(lines[0]));
  const missing = PRICE_COLUMNS.filter((c) => idx[c] === undefined);
  if (missing.length) {
    throw new Error(label + ': أعمدة ناقصة: ' + missing.join(', ') + '. المطلوب: ' + PRICE_COLUMNS.join(','));
  }

  const rows = [];
  const seen = new Map();
  let bad = 0;
  const samples = [];

  for (let i = 1; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim()) continue;
    const cells = splitLine(raw);
    const date = cells[idx.date];
    const ticker = (cells[idx.ticker] || '').toUpperCase();

    if (!isDate(date) || !ticker || !/^[A-Z0-9.\-]{1,12}$/.test(ticker)) {
      bad++;
      if (samples.length < 5) samples.push('سطر ' + (i + 1));
      continue;
    }
    const open = num(cells[idx.open]);
    const high = num(cells[idx.high]);
    const low = num(cells[idx.low]);
    const close = num(cells[idx.close]);
    const volume = idx.volume === undefined ? 0 : num(cells[idx.volume]);
    const value = idx.value === undefined ? NaN : num(cells[idx.value]);

    const ok =
      Number.isFinite(open) &&
      Number.isFinite(high) &&
      Number.isFinite(low) &&
      Number.isFinite(close) &&
      open > 0 &&
      high > 0 &&
      low > 0 &&
      close > 0 &&
      high >= low &&
      (idx.volume === undefined || (Number.isFinite(volume) && volume >= 0)) &&
      (!Number.isFinite(value) || value >= 0);

    if (!ok) {
      bad++;
      if (samples.length < 5) samples.push('سطر ' + (i + 1));
      continue;
    }

    const derivedValue = Number.isFinite(value) ? value : close * Math.max(volume, 0);
    const key = ticker + '|' + date;
    const row = { date, ticker, open, high, low, close, volume, value: derivedValue };
    if (seen.has(key)) {
      // آخر سطر يفوز لنفس (التاريخ، الاسم)
      rows[seen.get(key)] = row;
      warnings.push('سطر مكرر استُبدل: ' + key);
      continue;
    }
    seen.set(key, rows.length);
    rows.push(row);
  }

  if (bad > 0) {
    warnings.push('أسعار: تم تجاهل ' + bad + ' سطر غلط (' + samples.join(', ') + ')');
  }
  if (!rows.length) {
    throw new Error(label + ': لا يوجد أي سطر صالح.');
  }
  rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.ticker.localeCompare(b.ticker)));
  return { rows, warnings };
}

export function parseActionsCsv(text, label = 'actions.csv') {
  const warnings = [];
  const lines = String(text).split(/\r?\n/);
  const rows = [];
  if (!lines.length || !lines[0].trim()) return { rows, warnings };

  const idx = headerIndex(splitLine(lines[0]));
  const missing = ACTION_COLUMNS.filter((c) => idx[c] === undefined);
  if (missing.length) {
    throw new Error(label + ': أعمدة ناقصة: ' + missing.join(', ') + '. المطلوب: ' + ACTION_COLUMNS.join(','));
  }

  let bad = 0;
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const cells = splitLine(lines[i]);
    const ticker = (cells[idx.ticker] || '').toUpperCase();
    const date = cells[idx.date];
    const type = (cells[idx.type] || '').toLowerCase();
    const factor = num(cells[idx.factor]);
    const cash = num(cells[idx.cash]);

    if (!ticker || !isDate(date) || !ACTION_TYPES.has(type)) {
      bad++;
      continue;
    }
    if (type === 'dividend') {
      if (!Number.isFinite(cash) || cash <= 0) {
        bad++;
        continue;
      }
      rows.push({ ticker, date, type, factor: 1, cash });
    } else {
      if (!Number.isFinite(factor) || factor <= 0) {
        bad++;
        continue;
      }
      rows.push({ ticker, date, type, factor, cash: 0 });
    }
  }
  if (bad > 0) warnings.push('أحداث الشركات: تم تجاهل ' + bad + ' سطر غلط');
  rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.ticker.localeCompare(b.ticker)));
  return { rows, warnings };
}

export { PRICE_COLUMNS, ACTION_COLUMNS };
