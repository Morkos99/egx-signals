// المصدر الثاني: الموقع الرسمي الجديد لبورصة مصر. الهيدر إلزامي.
// الحقول الفعلية: reuters، lastPrice، openPrice، high، low، volume، value، lastTradeDate.
import { fetchJson, findArray, pick, toNum } from './util.mjs';
import { normalizeTicker } from './arabfinance.mjs';

const HEADERS = { 'x-egx-bff-request': '1' };

function fromWriteTime(w) {
  const s = String(w || '');
  if (s.length >= 8) return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8);
  return null;
}

export function parseEgx(payload) {
  const rows = [];
  for (const item of findArray(payload)) {
    let ticker = normalizeTicker(pick(item, ['reuters', 'Reuters', 'symbol', 'code', 'ticker']));
    if (!ticker) ticker = normalizeTicker(pick(item, ['isin', 'ISIN']));
    if (!ticker) continue;

    const close = toNum(pick(item, ['lastPrice', 'closePrice', 'close', 'price']));
    if (!Number.isFinite(close) || close <= 0) continue;
    const open = toNum(pick(item, ['openPrice', 'open']));
    const high = toNum(pick(item, ['high', 'highPrice']));
    const low = toNum(pick(item, ['low', 'lowPrice']));
    const volume = toNum(pick(item, ['volume', 'totalVolume']));
    const value = toNum(pick(item, ['value', 'totalValue', 'turnover']));
    const rawDate = pick(item, ['lastTradeDate', 'tradeDate']);
    let tradeDate = typeof rawDate === 'string' && rawDate.length >= 10 ? rawDate.slice(0, 10) : null;
    if (!tradeDate) tradeDate = fromWriteTime(pick(item, ['writeTime']));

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
  const map = new Map(rows.map((r) => [r.ticker, r]));
  return [...map.values()];
}

export async function fetchEgx({ config }) {
  const url = config.live.sources.egx;
  const payload = await fetchJson(url, { headers: HEADERS, timeoutMs: config.live.timeoutMs });
  const rows = parseEgx(payload);
  if (!rows.length) throw new Error('الرد لا يحتوي على أسهم قابلة للقراءة');
  return rows;
}
