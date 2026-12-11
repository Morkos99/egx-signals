// صيغة إشارات إنستنكت الجاهزة: التاريخ، المجموعة، السهم، دخول/خروج، السعر المرجعي.
import { splitLine } from './csv.mjs';
import { normalizeHeader, normalizeTicker, parseLooseNumber, dateFromFilename } from './formats.mjs';

const ALIASES = {
  date: ['date', 'التاريخ', 'تاريخ', 'session'],
  group: ['group', 'المجموعة', 'مجموعة', 'strategy'],
  ticker: ['ticker', 'السهم', 'الرمز', 'symbol', 'stock'],
  side: ['side', 'action', 'النوع', 'نوع الإشارة', 'الإشارة', 'الحركة', 'signal'],
  price: ['ref_price', 'refprice', 'price', 'السعر المرجعي', 'السعر', 'سعر مرجعي'],
  note: ['note', 'reason', 'ملاحظة', 'السبب']
};

function buildIndex(cells) {
  const map = new Map();
  cells.forEach((c, i) => map.set(normalizeHeader(c), i));
  return (key) => {
    for (const alias of ALIASES[key]) {
      const i = map.get(normalizeHeader(alias));
      if (i !== undefined) return i;
    }
    return undefined;
  };
}

export function normalizeSide(raw) {
  const s = normalizeHeader(String(raw ?? ''));
  if (!s) return null;
  if (/^(entry|enter|buy|long|دخول|شراء|1)$/.test(s)) return 'entry';
  if (/^(exit|sell|short|خروج|بيع|0)$/.test(s)) return 'exit';
  return null;
}

export function isSignalFile(text) {
  const first = String(text || '').split(/\r?\n/).find((l) => l.trim());
  if (!first) return false;
  const cols = splitLine(first).map(normalizeHeader);
  const has = (k) => ALIASES[k].some((a) => cols.includes(normalizeHeader(a)));
  return has('group') && has('ticker') && has('side');
}

export function parseSignalFile(text, { label = 'signals.csv', date = null } = {}) {
  const warnings = [];
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/);
  if (!lines.length || !lines[0].trim()) throw new Error(label + ': الملف فاضي.');
  const idx = buildIndex(splitLine(lines[0]));
  if (idx('group') === undefined || idx('ticker') === undefined || idx('side') === undefined) {
    throw new Error(label + ': صيغة الإشارات تحتاج أعمدة المجموعة والسهم والنوع (دخول/خروج).');
  }
  const fallbackDate = date || dateFromFilename(label);
  const rows = [];
  let bad = 0;

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const cells = splitLine(lines[i]);
    const group = String(cells[idx('group')] ?? '').trim().toUpperCase();
    const ticker = normalizeTicker(cells[idx('ticker')]);
    const side = normalizeSide(cells[idx('side')]);
    const iDate = idx('date');
    const sessionDate = iDate !== undefined && cells[iDate] ? cells[iDate].trim() : fallbackDate;
    if (!group || !ticker || !side || !sessionDate) {
      bad++;
      continue;
    }
    const price = idx('price') !== undefined ? parseLooseNumber(cells[idx('price')]) : null;
    const note = idx('note') !== undefined ? String(cells[idx('note')] ?? '').trim() : '';
    rows.push({ date: sessionDate, group, ticker, side, refPrice: price, note });
  }

  if (bad) warnings.push(label + ': تم تجاهل ' + bad + ' سطر إشارة غير مكتمل');
  if (!rows.length) throw new Error(label + ': لا توجد أي إشارة صالحة.');
  return { rows, warnings, kind: 'signals' };
}
