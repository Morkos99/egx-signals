// Pure helpers for one Arab Finance marketwatch row.
// The official close is CLOSE_PRICE. LAST_CHANGE_PRC is computed from the last trade, not the
// auction close, so nothing here reads it. Any change is computed as close / previous close - 1.
// A stock with no auction keeps the previous close even when it traded during the day. Such a
// bar is marked close_no_auction so statistics and signals do not treat it as a normal flat bar.

export function pctChange(close, prev) {
  const c = Number(close), p = Number(prev);
  if (!Number.isFinite(c) || !Number.isFinite(p) || p <= 0) return null;
  return (c / p - 1) * 100;
}

export function isCloseNoAuction({ close, prev, volume }) {
  const c = Number(close), p = Number(prev), v = Number(volume);
  if (!Number.isFinite(c) || !Number.isFinite(p) || !Number.isFinite(v)) return false;
  return Math.abs(c - p) < 1e-9 && v > 0;
}

// ── توقيت القاهرة وبوابة إغلاق المزاد ────────────────────────────────────────
export function cairoDateTime(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const p = {};
  for (const part of parts) if (part.type !== 'literal') p[part.type] = part.value;
  return { date: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}${p.minute}`, time: `${p.hour}:${p.minute}` };
}

export function latestTradeDate(dates) {
  const valid = (dates || [])
    .map(d => String(d || '').trim().slice(0, 10))
    .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  return valid.length ? valid[valid.length - 1] : null;
}

// بوابة الجلسة: جلسة النهاردة ممنوعة قبل 15:00 القاهرة (السوق مفتوح/المزاد لسه مخلصش).
// جلسة قديمة من أراب فاينانس (afDate < cairoDate) مسموحة في أي وقت يكون السوق فيه مقفول
// عشان الاستدراك: الجلسات اللي فاتت تتلحق حتى لو النهاردة مش يوم جلسة.
export function closingSessionStatus({ cairoDate, cairoHM, afDate, forcedDate = null }) {
  if (forcedDate) return { ok: true, reason: '' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cairoDate || '')) return { ok: false, reason: 'تعذر تحديد تاريخ القاهرة' };
  if (!afDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(afDate))) {
    return { ok: false, reason: 'مفيش LAST_TRADE_DATE من أراب فاينانس' };
  }
  const dow = new Date(cairoDate + 'T12:00:00Z').getUTCDay();
  const tradingDay = dow >= 0 && dow <= 4; // الأحد=0 ... الخميس=4؛ الجمعة=5 والسبت=6
  if (tradingDay && (!cairoHM || cairoHM <= '1500')) {
    return { ok: false, reason: `الساعة ${cairoHM || '—'} القاهرة — السوق لسه مفتوح/المزاد لسه مخلصش (مسموح بعد 15:00)` };
  }
  if (afDate > cairoDate) {
    return { ok: false, reason: `LAST_TRADE_DATE من أراب فاينانس = ${afDate} أحدث من تاريخ القاهرة ${cairoDate}` };
  }
  if (afDate === cairoDate) return { ok: true, reason: '' };
  return { ok: true, reason: '', backfill: true, sessionDate: afDate };
}

export function normalizeAfRow(r) {
  const close = Number(r.CLOSE_PRICE);
  const prev = Number(r.PREVIOUS_CLOSE);
  const volume = r.TOTAL_VOLUME == null ? null : Number(r.TOTAL_VOLUME);
  const flags = isCloseNoAuction({ close, prev, volume }) ? ['close_no_auction'] : [];
  return {
    open: r.OPEN_PRICE,
    high: r.HIGH_PRICE,
    low: r.LOW_PRICE,
    close,
    vol: volume,
    val: r.TOTAL_VALUE ?? null,
    prev,
    lastTrade: r.LAST_TRADE_PRICE == null ? null : Number(r.LAST_TRADE_PRICE),
    changePct: pctChange(close, prev),
    flags,
    raw: r,
  };
}
