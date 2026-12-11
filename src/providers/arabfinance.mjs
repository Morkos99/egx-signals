// المصدر الأساسي: عرب فاينانس marketwatch.
// الحقول الفعلية: Reuters، OPEN_PRICE، HIGH_PRICE، LOW_PRICE، CLOSE_PRICE،
// TOTAL_VOLUME، TOTAL_VALUE، LAST_TRADE_DATE.
import { fetchJson, findArray, pick, toNum } from './util.mjs';

/** "INFI.CA" → "INFI" */
export function normalizeTicker(raw) {
  return String(raw || '')
    .toUpperCase()
    .trim()
    .replace(/\.CA$/, '')
    .replace(/\s+/g, '');
}

export function parseArabFinance(payload) {
  const rows = [];
  for (const item of findArray(payload)) {
    let ticker = normalizeTicker(pick(item, ['Reuters', 'reuters', 'symbol', 'code']));
    if (!ticker) ticker = normalizeTicker(pick(item, ['SYMBOL_CODE', 'englishName', 'ENG_NAME']));
    if (!ticker) continue;

    const close = toNum(pick(item, ['CLOSE_PRICE', 'closePrice', 'LAST_TRADE_PRICE', 'lastPrice', 'vwap', 'price']));
    if (!Number.isFinite(close) || close <= 0) continue;
    const open = toNum(pick(item, ['OPEN_PRICE', 'openPrice', 'open']));
    const high = toNum(pick(item, ['HIGH_PRICE', 'highPrice', 'high']));
    const low = toNum(pick(item, ['LOW_PRICE', 'lowPrice', 'low']));
    const volume = toNum(pick(item, ['TOTAL_VOLUME', 'totalVolume', 'volume']));
    const value = toNum(pick(item, ['TOTAL_VALUE', 'totalValue', 'value']));
    const rawDate = pick(item, ['LAST_TRADE_DATE', 'lastTradeDate', 'tradeDate']);
    const tradeDate = typeof rawDate === 'string' && rawDate.length >= 10 ? rawDate.slice(0, 10) : null;

    rows.push({
      ticker,
      open: Number.isFinite(open) && open > 0 ? open : close,
      high: Number.isFinite(high) && high > 0 ? high : close,
      low: Number.isFinite(low) && low > 0 ? low : close,
      close,
      volume: Number.isFinite(volume) && volume >= 0 ? volume : 0,
      value: Number.isFinite(value) && value >= 0 ? value : Number.isFinite(volume) ? close * volume : 0,
      tradeDate
    });
  }
  // آخر سطر لكل اسم يفوز
  const map = new Map(rows.map((r) => [r.ticker, r]));
  return [...map.values()];
}

export async function fetchArabFinance({ config }) {
  const url = config.live.sources.arabfinance;
  const payload = await fetchJson(url, { timeoutMs: config.live.timeoutMs });
  const rows = parseArabFinance(payload);
  if (!rows.length) throw new Error('الرد لا يحتوي على أسهم قابلة للقراءة');
  return rows;
}
