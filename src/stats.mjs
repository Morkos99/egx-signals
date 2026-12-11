// إحصائيات الأداء: لكل مجموعة ولكل فترة. مبنية على الصفقات المغلقة (realized).

export const PERIODS = [
  { key: 'all', label: 'كل الفترات', labelEn: 'All periods', sessions: null },
  { key: 'p250', label: 'آخر 250 جلسة', labelEn: 'Last 250 sessions', sessions: 250 },
  { key: 'p60', label: 'آخر 60 جلسة', labelEn: 'Last 60 sessions', sessions: 60 },
  { key: 'p20', label: 'آخر 20 جلسة', labelEn: 'Last 20 sessions', sessions: 20 }
];

function round(n, d = 2) {
  return Number.isFinite(n) ? Number(n.toFixed(d)) : null;
}

export function median(values) {
  if (!values.length) return null;
  const a = [...values].sort((x, y) => x - y);
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}

/** يثري الصفقة بعدد جلسات الاحتفاظ باستخدام تقويم الجلسات. */
export function withHoldingDays(trades, calendar) {
  const index = new Map(calendar.map((d, i) => [d, i]));
  return trades.map((t) => {
    const a = index.get(t.entryDate);
    const b = index.get(t.exitDate);
    const hold = a === undefined || b === undefined ? null : b - a;
    return { ...t, holdSessions: hold };
  });
}

/** إحصائيات صفقات لفترة محددة. */
export function tradeStats(trades, { capital, periodSessions = null }) {
  const sorted = [...trades].sort((a, b) => (a.exitDate < b.exitDate ? -1 : a.exitDate > b.exitDate ? 1 : 0));
  const pnls = sorted.map((t) => (Number.isFinite(t.pnl) ? t.pnl : 0));
  const total = pnls.reduce((a, b) => a + b, 0);
  const wins = pnls.filter((p) => p > 0).length;
  const best = pnls.length ? Math.max(...pnls) : null;
  const worst = pnls.length ? Math.min(...pnls) : null;
  const holds = sorted.map((t) => t.holdSessions).filter((h) => Number.isFinite(h));

  // أقصى تراجع على منحنى الربح المحقق
  let equity = capital;
  let peak = capital;
  let maxDd = 0;
  for (const p of pnls) {
    equity += p;
    peak = Math.max(peak, equity);
    if (peak > 0) maxDd = Math.max(maxDd, ((peak - equity) / peak) * 100);
  }

  const top3 = [...pnls].sort((a, b) => b - a).slice(0, 3);
  const withoutTop3 = top3.reduce((a, v) => a + v, total);

  return {
    periodSessions,
    trades: sorted.length,
    cumulativeReturnPct: round((total / capital) * 100),
    maxDrawdownPct: round(maxDd),
    winRatePct: sorted.length ? round((wins / sorted.length) * 100) : null,
    avgTrade: sorted.length ? round(total / sorted.length) : null,
    bestTrade: best === null ? null : round(best),
    worstTrade: worst === null ? null : round(worst),
    medianHoldSessions: holds.length ? round(median(holds), 1) : null,
    returnWithoutTop3Pct: round((withoutTop3 / capital) * 100),
    realizedPnl: round(total)
  };
}

/** كل الإحصائيات: لكل مجموعة ولكل فترة + صف إجمالي. */
export function buildStats({ config, trades, calendar }) {
  const enriched = withHoldingDays(trades, calendar);
  const capital = config.capital;
  const groupKeys = config.groups.map((g) => g.key);
  const rows = [];

  const rowsFor = (key, label, list) => {
    for (const period of PERIODS) {
      let selected = list;
      if (period.sessions !== null) {
        const cutoff = calendar.length - period.sessions;
        const index = new Map(calendar.map((d, i) => [d, i]));
        selected = list.filter((t) => {
          const i = index.get(t.exitDate);
          return i !== undefined && i >= cutoff;
        });
      }
      const s = tradeStats(selected, { capital, periodSessions: period.sessions });
      rows.push({
        group: key,
        groupLabel: label,
        period: period.key,
        periodLabel: period.label,
        periodLabelEn: period.labelEn,
        ...s
      });
    }
  };

  for (const key of groupKeys) {
    const list = enriched.filter((t) => t.group === key);
    rowsFor(key, key, list);
  }
  rowsFor('ALL', 'الإجمالي', enriched);

  return { rows, trades: enriched, groupKeys };
}
