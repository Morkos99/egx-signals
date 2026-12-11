// استخراج مرن من JSON غير معروف الشكل + جلب آمن بمهلة.
export function pick(obj, names) {
  for (const n of names) {
    if (obj && obj[n] !== undefined && obj[n] !== null && obj[n] !== '') return obj[n];
    const lower = n.toLowerCase();
    for (const k of Object.keys(obj || {})) {
      if (k.toLowerCase() === lower && obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return obj[k];
    }
  }
  return undefined;
}

export function toNum(v) {
  if (v === undefined || v === null) return NaN;
  const s = String(v).replace(/,/g, '').replace(/%/g, '').trim();
  if (!s) return NaN;
  return Number(s);
}

export function findArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  const candidates = ['data', 'Data', 'items', 'Items', 'result', 'Result', 'rows', 'Rows', 'marketwatch', 'MarketWatch'];
  for (const c of candidates) {
    const v = payload[c];
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object') {
      const inner = findArray(v);
      if (inner.length) return inner;
    }
  }
  for (const k of Object.keys(payload)) {
    const v = payload[k];
    if (Array.isArray(v) && v.length && typeof v[0] === 'object') return v;
  }
  return [];
}

export async function fetchJson(url, { headers = {}, timeoutMs = 20000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { accept: 'application/json, text/plain, */*', 'user-agent': 'egx-signals/1.0 (+github)', ...headers },
      signal: controller.signal
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      throw new Error('الرد ليس JSON صالحًا');
    }
  } finally {
    clearTimeout(timer);
  }
}
