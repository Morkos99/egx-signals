// مقارنة إشارات خارجية (إنستنكت) بإشارات محركنا لنفس الجلسة.
import { prepareUniverse, computeGroups, simulate } from './engine.mjs';

/** إشارات محركنا لجلسة محددة، من البيانات المحلية فقط. */
export function computeOurSignalsForDate({ config, priceRows, actionRows, date }) {
  const filtered = priceRows.filter((r) => r.date <= date);
  if (!filtered.length) return null;
  const universe = prepareUniverse({ priceRows: filtered, actionRows, config });
  const groupsResult = computeGroups({ config, universe });
  const sim = simulate({ config, universe, groups: groupsResult.groups, warnings: [] });
  if (sim.lastSession !== date) return null;

  const byGroup = new Map();
  for (const g of groupsResult.groups) byGroup.set(g.key, { entries: [], exits: [], keys: g.keys });

  const priceOf = (ticker) => {
    const s = universe.tickers.get(ticker);
    if (!s) return null;
    const i = s.indexByDate.get(date);
    return i === undefined ? null : s.close[i];
  };

  for (const o of sim.pendingEntries) {
    const g = byGroup.get(o.groupKey);
    if (g) g.entries.push({ ticker: o.ticker, refPrice: priceOf(o.ticker), indicators: o.indicators || {} });
  }
  for (const o of sim.pendingExits) {
    const g = byGroup.get(o.groupKey || o.group);
    if (g) g.exits.push({ ticker: o.ticker, refPrice: priceOf(o.ticker), reason: o.reason });
  }

  // حالة المفاتيح لكل (مجموعة، سهم) في هذه الجلسة — لتفسير الاختلاف
  const tIndex = universe.calendar.indexOf(date);
  const keyState = new Map(); // "G|TICKER" → {on, off:[names]}
  const liquidity = new Map();
  for (const g of groupsResult.groups) {
    for (const [ticker, arr] of g.on) {
      const s = universe.tickers.get(ticker);
      if (!s || s.indexByDate.get(date) === undefined) continue;
      const perKey = g.perTickerIndicators.get(ticker) || [];
      const off = [];
      g.keys.forEach((k, ki) => {
        const stateArr = perKey[ki];
        const i = s.indexByDate.get(date);
        if (!stateArr || stateArr[i] !== 1) off.push(k);
      });
      keyState.set(g.key + '|' + ticker, { on: arr[tIndex] === 1, off });
    }
  }

  return {
    session: date,
    byGroup,
    keyState,
    positions: sim.positions,
    warnings: sim.warnings,
    tickers: universe.tickers.size
  };
}

function reasonFor({ mine, group, ticker, side, sim }) {
  const st = mine.keyState.get(group + '|' + ticker);
  const held = mine.positions.find((p) => p.ticker === ticker);

  if (!st) return 'السهم غير موجود في بياناتنا لهذا التاريخ';

  if (side === 'entry') {
    if (held) return 'عندنا مركز مفتوح بالفعل في ' + ticker + ' (مجموعة ' + held.group + ')';
    if (st.off.length) return 'مفاتيحنا مطفية: ' + st.off.join(', ');
    const blocked = (sim.warnings || []).find((w) => w.includes(ticker) && w.includes('لا شراء'));
    if (blocked) return blocked;
    const noCash = (sim.warnings || []).find((w) => w.includes(ticker) && w.includes('الكاش'));
    if (noCash) return noCash;
    return 'المفاتيح مفتوحة لكن الإشارة لم تُنفَّذ عندنا (خانات/كاش/سيولة)';
  }

  if (!held) return 'لا يوجد مركز مفتوح عندنا في ' + ticker;
  if (held.group !== group) return 'المركز مفتوح عندنا في مجموعة ' + held.group + ' — خروج ' + group + ' لا ينطبق';
  if (st.off.length === 0) return 'مفاتيحنا ما زالت مفتوحة — لا نبيع';
  return 'إشارة الخروج عندهم أسبق من إشارتنا';
}

export function compareSignals({ theirRows, mine, simWarnings = [] }) {
  const agree = [];
  const disagree = [];
  const onlyTheirs = [];

  const key = (g, t) => g + '|' + t;
  const ourIndex = new Map();
  if (mine) {
    for (const [g, data] of mine.byGroup) {
      for (const e of data.entries) ourIndex.set(key(g, e.ticker), { side: 'entry', ...e });
      for (const x of data.exits) ourIndex.set(key(g, x.ticker), { side: 'exit', ...x });
    }
  }
  const matchedOurs = new Set();

  for (const row of theirRows) {
    const k = key(row.group, row.ticker);
    const ours = ourIndex.get(k);
    if (ours && ours.side === row.side) {
      agree.push({
        group: row.group,
        ticker: row.ticker,
        side: row.side,
        theirPrice: row.refPrice,
        ourPrice: ours.refPrice,
        priceDiff: row.refPrice !== null && ours.refPrice !== null ? Number((row.refPrice - ours.refPrice).toFixed(4)) : null
      });
      matchedOurs.add(k);
      continue;
    }
    if (ours) {
      disagree.push({
        group: row.group,
        ticker: row.ticker,
        theirSide: row.side,
        ourSide: ours.side,
        theirPrice: row.refPrice,
        ourPrice: ours.refPrice,
        reason: ours.side === 'exit' ? 'عندنا خروج بدلًا من دخول' : 'عندنا دخول بدلًا من خروج'
      });
      matchedOurs.add(k);
      continue;
    }
    onlyTheirs.push({
      group: row.group,
      ticker: row.ticker,
      side: row.side,
      theirPrice: row.refPrice,
      note: row.note || '',
      reason: mine ? reasonFor({ mine, group: row.group, ticker: row.ticker, side: row.side, sim: { warnings: simWarnings } }) : 'لا توجد بيانات أسعار عندنا لهذا التاريخ (المقارنة غير ممكنة)'
    });
  }

  const onlyOurs = [];
  if (mine) {
    for (const [g, data] of mine.byGroup) {
      for (const e of data.entries) {
        if (!matchedOurs.has(key(g, e.ticker))) onlyOurs.push({ group: g, ticker: e.ticker, side: 'entry', ourPrice: e.refPrice });
      }
      for (const x of data.exits) {
        if (!matchedOurs.has(key(g, x.ticker))) onlyOurs.push({ group: g, ticker: x.ticker, side: 'exit', ourPrice: x.refPrice });
      }
    }
  }

  const theirTotal = theirRows.length;
  const oursTotal = oursTotalCount(mine);
  return {
    summary: {
      theirTotal,
      oursTotal,
      agree: agree.length,
      disagree: disagree.length,
      onlyTheirs: onlyTheirs.length,
      onlyOurs: onlyOurs.length,
      agreementPct: theirTotal ? Number(((agree.length / theirTotal) * 100).toFixed(1)) : null
    },
    agree,
    disagree,
    onlyTheirs,
    onlyOurs
  };
}

function oursTotalCount(mine) {
  if (!mine) return 0;
  let n = 0;
  for (const data of mine.byGroup.values()) n += data.entries.length + data.exits.length;
  return n;
}
