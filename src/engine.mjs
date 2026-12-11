// المحرك: يبني السلاسل، يعدّل التجزئة/الحقوق، يحسب المفاتيح، وينفّذ المحفظة.
// دالة صافية تقريبًا: نفس المدخلات = نفس المخرجات، بغض النظر عن وضع التشغيل.
import { buildIndicator, computeState } from './indicators/index.mjs';
import { meanAt } from './indicators/lib.mjs';

const MS_DAY = 86400000;

/** تقريب لشبكة السعر: 0.01 للأسعار ≥ 2 و 0.001 لأقل. */
export function roundToGrid(price, grid) {
  if (!Number.isFinite(price) || price <= 0) return NaN;
  const step = price >= grid.highFrom ? grid.highStep : grid.lowStep;
  return Number((Math.round(price / step) * step).toFixed(6));
}

function addDays(date, n) {
  return new Date(new Date(date + 'T00:00:00Z').getTime() + n * MS_DAY).toISOString().slice(0, 10);
}

/** يبني سلاسل لكل اسم + تقويم الجلسات + عوامل التعديل للإشارة فقط. */
export function prepareUniverse({ priceRows, actionRows = [], config }) {
  const warnings = [];
  const byTicker = new Map();

  for (const r of priceRows) {
    if (!byTicker.has(r.ticker)) byTicker.set(r.ticker, new Map());
    byTicker.get(r.ticker).set(r.date, r);
  }

  const actionsByTicker = new Map();
  for (const a of actionRows) {
    if (!actionsByTicker.has(a.ticker)) actionsByTicker.set(a.ticker, []);
    actionsByTicker.get(a.ticker).push(a);
  }

  const dates = new Set();
  const tickers = new Map();

  for (const [ticker, map] of byTicker) {
    const rows = [...map.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
    for (const r of rows) dates.add(r.date);
    const s = {
      ticker,
      dates: rows.map((r) => r.date),
      open: rows.map((r) => r.open),
      high: rows.map((r) => r.high),
      low: rows.map((r) => r.low),
      close: rows.map((r) => r.close),
      volume: rows.map((r) => (Number.isFinite(r.volume) ? r.volume : 0)),
      value: rows.map((r) => (Number.isFinite(r.value) ? r.value : 0)),
      highAdj: [],
      lowAdj: [],
      adjClose: [],
      dividends: [],
      indexByDate: new Map()
    };
    s.dates.forEach((d, i) => s.indexByDate.set(d, i));

    // عوامل التعديل: تُطبَّق على الأسعار الأقدم من تاريخ الحدث.
    const acts = (actionsByTicker.get(ticker) || []).slice().sort((a, b) => (a.date < b.date ? -1 : 1));
    const priceActs = acts.filter((a) => a.type === 'split' || a.type === 'rights');
    s.dividends = acts.filter((a) => a.type === 'dividend');

    // المرور العكسي: cum[i] = حاصل ضرب عوامل كل حدث تاريخه بعد اليوم i.
    const cum = new Array(s.dates.length).fill(1);
    let prod = 1;
    let ai = priceActs.length - 1;
    for (let i = s.dates.length - 1; i >= 0; i--) {
      while (ai >= 0 && priceActs[ai].date > s.dates[i]) {
        prod *= priceActs[ai].factor;
        ai--;
      }
      cum[i] = prod;
    }

    s.adjClose = s.close.map((c, i) => c * cum[i]);
    s.highAdj = s.high.map((h, i) => h * cum[i]);
    s.lowAdj = s.low.map((l, i) => l * cum[i]);
    s.length = s.dates.length; // مطلوب لدوال المؤشرات
    tickers.set(ticker, s);
  }

  const calendar = [...dates].sort();
  return { calendar, tickers, warnings };
}

function emptyState(len) {
  return new Uint8Array(len);
}

/** يحسب مصفوفة حالة كل مجموعة على التقويم العام. */
export function computeGroups({ config, universe }) {
  const { calendar, tickers } = universe;
  const warnings = [];
  const cache = new Map(); // ticker|name|params → Uint8Array(ticker days)
  const groups = [];

  for (const g of config.groups) {
    const specs = g.keys.map((k) => buildIndicator(k, config.indicatorParams));
    for (const sp of specs) {
      if (!sp.ok) warnings.push('مجموعة ' + g.key + ': ' + sp.error);
    }
    const on = new Map();
    const perTickerIndicators = new Map();

    for (const [ticker, series] of tickers) {
      const perKey = [];
      for (const sp of specs) {
        if (!sp.ok) {
          perKey.push(null);
          continue;
        }
        const sig = ticker + '|' + sp.name + '|' + JSON.stringify(sp.params);
        let states = cache.get(sig);
        if (!states) {
          states = computeState(sp, series);
          cache.set(sig, states);
        }
        perKey.push(states);
      }

      const arr = emptyState(calendar.length);
      for (let t = 0; t < calendar.length; t++) {
        const i = series.indexByDate.get(calendar[t]);
        if (i === undefined) continue;
        let ok = true;
        for (const st of perKey) {
          if (!st || st[i] !== 1) {
            ok = false;
            break;
          }
        }
        arr[t] = ok ? 1 : 0;
      }
      on.set(ticker, arr);
      perTickerIndicators.set(ticker, perKey);
    }

    groups.push({ key: g.key, enabled: g.enabled !== false, exitRule: g.exitRule || 'keys', keys: g.keys, on, perTickerIndicators });
  }

  return { groups, warnings };
}

/** مصفوفة سيولة على التقويم العام لكل اسم. */
function liquidityMap({ config, universe }) {
  const { calendar, tickers } = universe;
  const need = Math.max(1, config.liquidity.lookback);
  const minSessions = Math.min(20, need);
  const out = new Map();
  for (const [ticker, series] of tickers) {
    const arr = new Uint8Array(calendar.length);
    for (let t = 0; t < calendar.length; t++) {
      const i = series.indexByDate.get(calendar[t]);
      if (i === undefined || i < 1) continue;
      const n = Math.min(need, i);
      if (n < Math.min(minSessions, i)) continue;
      const avg = meanAt(series.value, n, i - 1);
      arr[t] = Number.isFinite(avg) && avg >= config.liquidity.minAvgValue ? 1 : 0;
    }
    out.set(ticker, arr);
  }
  return out;
}

/**
 * المحاكاة الكاملة. كل الأوامر تُنفَّذ على إغلاق الجلسة التالية للإشارة.
 * الخروج قبل الدخول في نفس الجلسة.
 */
export function simulate({ config, universe, groups, warnings = [] }) {
  const { calendar, tickers } = universe;
  const liquid = liquidityMap({ config, universe });
  const commPct = config.costs.commissionPct / 100;
  const slip = config.costs.slippagePct / 100;
  const perOrder = config.costs.commissionPerOrder;
  const maxGap = config.entry.maxGapPct / 100;
  const trailPct = config.exit.trailingStopPct / 100;
  const slotSize = 1 / Math.max(1, config.slots);

  let cash = config.capital;
  const positions = new Map(); // ticker → position
  let pendingEntries = []; // {groupKey, ticker, signalDate, execAt, keyStates}
  let pendingExits = []; // {ticker, signalDate, execAt, reason}
  const trades = [];
  const executed = [];

  const equityAt = (t) => {
    let v = cash;
    for (const [ticker, pos] of positions) {
      const s = tickers.get(ticker);
      const i = s.indexByDate.get(calendar[t]);
      const px = i === undefined ? pos.lastPrice : s.close[i];
      v += pos.shares * px;
    }
    return v;
  };

  for (let t = 0; t < calendar.length; t++) {
    const date = calendar[t];
    const nextDate = t + 1 < calendar.length ? calendar[t + 1] : addDays(date, 1);

    // 1) الخروج أولًا
    const exitsNow = pendingExits.filter((o) => o.execAt === t);
    pendingExits = pendingExits.filter((o) => o.execAt !== t);
    for (const o of exitsNow) {
      const pos = positions.get(o.ticker);
      if (!pos) continue;
      const s = tickers.get(o.ticker);
      const i = s.indexByDate.get(date);
      if (i === undefined) {
        pendingExits.push({ ...o, execAt: t + 1 });
        continue;
      }
      const fill = roundToGrid(s.close[i] * (1 - slip), config.grid);
      const gross = fill * pos.shares;
      const fee = gross * commPct + perOrder;
      cash += gross - fee;
      positions.delete(o.ticker);
      const pnl = gross - fee - (pos.costBasis || 0);
      trades.push({
        ticker: o.ticker,
        group: pos.group,
        entryDate: pos.entryDate,
        entryPrice: pos.entryPrice,
        exitDate: date,
        exitPrice: fill,
        shares: pos.shares,
        pnl: Number(pnl.toFixed(2)),
        reason: o.reason
      });
      executed.push({ date, side: 'خروج', ticker: o.ticker, group: pos.group, price: fill, shares: pos.shares, fee: Number(fee.toFixed(2)), reason: o.reason });
    }

    // 2) الدخول بعد الخروج
    const entriesNow = pendingEntries.filter((o) => o.execAt === t);
    pendingEntries = pendingEntries.filter((o) => o.execAt !== t);
    for (const o of entriesNow) {
      const s = tickers.get(o.ticker);
      const i = s.indexByDate.get(date);
      if (i === undefined) {
        pendingEntries.push({ ...o, execAt: t + 1 });
        continue;
      }
      if (positions.has(o.ticker)) continue;
      if (positions.size >= config.slots) {
        warnings.push('جلسة ' + date + ': الخانات ممتلئة، لم يُشترَ ' + o.ticker);
        continue;
      }
      const prevClose = i > 0 ? s.close[i - 1] : s.close[i];
      const gap = prevClose > 0 ? s.close[i] / prevClose - 1 : 0;
      if (gap >= maxGap) {
        warnings.push('جلسة ' + date + ': ' + o.ticker + ' ارتفع ' + (gap * 100).toFixed(1) + '% في جلسة التنفيذ — لا شراء.');
        continue;
      }
      const fill = roundToGrid(s.close[i] * (1 + slip), config.grid);
      if (!Number.isFinite(fill)) continue;
      const equity = equityAt(t);
      const target = equity * slotSize;
      let shares = Math.floor(target / (fill * (1 + commPct)));
      while (shares > 0 && fill * shares + fill * shares * commPct + perOrder > cash) shares--;
      if (shares < 1) {
        warnings.push('جلسة ' + date + ': الكاش لا يكفي لشراء ' + o.ticker);
        continue;
      }
      const gross = fill * shares;
      const fee = gross * commPct + perOrder;
      cash -= gross + fee;
      positions.set(o.ticker, {
        ticker: o.ticker,
        group: o.groupKey,
        shares,
        entryPrice: fill,
        entryDate: date,
        lastPrice: fill,
        highWater: s.close[i],
        costBasis: gross + fee
      });
      executed.push({ date, side: 'دخول', ticker: o.ticker, group: o.groupKey, price: fill, shares, fee: Number(fee.toFixed(2)) });
    }

    // 3) التوزيعات النقدية
    for (const [ticker, pos] of positions) {
      const s = tickers.get(ticker);
      for (const d of s.dividends) {
        if (d.date === date && Number.isFinite(d.cash)) {
          cash += pos.shares * d.cash;
          executed.push({ date, side: 'توزيع', ticker, group: pos.group, price: 0, shares: pos.shares, cash: Number((pos.shares * d.cash).toFixed(2)) });
        }
      }
      const i = s.indexByDate.get(date);
      if (i !== undefined) {
        pos.lastPrice = s.close[i];
        pos.highWater = Math.max(pos.highWater || s.close[i], s.close[i]);
      }
    }

    // 4) إشارات اليوم → تنفيذ الجلسة التالية (إشارات آخر جلسة تُبلغ ولا تُنفَّذ بعد)
    const pendingExitTickers = new Set(pendingExits.map((o) => o.ticker));
    const pendingEntryTickers = new Set(pendingEntries.map((o) => o.ticker));

    for (const g of groups) {
      if (!g.enabled) continue;
      for (const [ticker, onArr] of g.on) {
        const s = tickers.get(ticker);
        if (s.indexByDate.get(date) === undefined) continue;
        const pos = positions.get(ticker);
        const isOn = onArr[t] === 1;

        if (pos && pos.group === g.key) {
          const entryIdx = s.indexByDate.get(pos.entryDate);
          const curIdx = s.indexByDate.get(date);
          const afterEntry = curIdx !== undefined && entryIdx !== undefined && curIdx > entryIdx;
          let reason = null;
          if (afterEntry && !isOn) reason = 'المفاتيح توقفت';
          if (g.exitRule === 'trail25' && afterEntry) {
            const stop = (pos.highWater || 0) * (1 - trailPct);
            if (Number.isFinite(stop) && s.close[curIdx] <= stop) {
              reason = 'وقف 25% من أعلى سعر';
            }
          }
          if (reason && !pendingExitTickers.has(ticker)) {
            pendingExits.push({ ticker, group: g.key, signalDate: date, execAt: t + 1, reason });
            pendingExitTickers.add(ticker);
          }
        } else if (!pos && isOn && !pendingEntryTickers.has(ticker)) {
          if (!liquid.get(ticker)?.[t]) continue;
          if (positions.size + pendingEntries.length >= config.slots) continue;
          const states = {};
          const perKey = g.perTickerIndicators.get(ticker) || [];
          g.keys.forEach((k, ki) => {
            const arr = perKey[ki];
            states[k] = arr && arr[s.indexByDate.get(date)] === 1 ? 1 : 0;
          });
          pendingEntries.push({ ticker, groupKey: g.key, signalDate: date, execAt: t + 1, indicators: states });
          pendingEntryTickers.add(ticker);
        }
      }
    }
  }

  const last = calendar[calendar.length - 1];
  const positionsOut = [...positions.values()].map((p) => {
    const s = tickers.get(p.ticker);
    const px = p.lastPrice;
    return {
      ticker: p.ticker,
      group: p.group,
      shares: p.shares,
      entryDate: p.entryDate,
      entryPrice: p.entryPrice,
      highWater: Number((p.highWater || 0).toFixed(4)),
      lastClose: px,
      marketValue: Number((p.shares * px).toFixed(2)),
      pnlPct: Number((((px - p.entryPrice) / p.entryPrice) * 100).toFixed(2))
    };
  });

  const equity = cash + positionsOut.reduce((a, p) => a + p.marketValue, 0);

  return {
    lastSession: last,
    calendar,
    cash: Number(cash.toFixed(2)),
    equity: Number(equity.toFixed(2)),
    positions: positionsOut,
    pendingEntries,
    pendingExits,
    trades,
    executed,
    warnings
  };
}
