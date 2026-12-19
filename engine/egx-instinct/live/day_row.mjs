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
