// measure.mjs — THE single measurement module. Spec: src/backup/spec_addendum.md revision 3, sections 3-7.
// Every script that reports a return, a drawdown, a trade statistic or a gate calls this file.
// No other file may define a capital model, an equity curve, a drawdown, a per-trade statistic or a gate.
//
//   capital (4.1-4.4): ONE continuous account, 100,000 at the first bar of the window, no annual reset.
//                      max 10 open positions, size = equity/10 at entry, cash check enforced,
//                      a signal that finds no slot or no cash is BLOCKED and counted, never queued.
//                      signals in bar order, ties alphabetical by ticker, exits before entries.
//   entry/exit (3):    signal is read on the close of bar i; entry is executed on the close of the NEXT
//                      session (bar i+1) at close*(1+0.005), snapped to the tick grid. Exit is also
//                      executed at the close of the session after its signal/stop bar, close*(1-0.005).
//                      No price from the signal session or earlier is used for the fill.
//   MTM (4.5):         equity(d) = cash + sum(shares * close(d)) every day.
//   returns (4.7):     cumulative = last/100000-1; a year's return = (closing-opening)/opening.
//   drawdown (4.8):    from the running peak of the continuous daily MTM curve; daysUnderPeak in calendar days.
//   exposure (4.9):    mean(invested/equity), information only, never an adjustment.
//   trades (4.6):      ONE trade per entry->exit, attributed to the year it CLOSED, no leg splitting.
//   gates (5):         each gate carries its own window inside the check.
//   selection (6):     rank on 2017-2023 only; 2024-2026 is validation, never the basis of a pick.
import fs from 'fs';
import path from 'path';
import { loadBarsCached } from './data_cache.mjs';
import { prepStock, SLIP, START } from './lib.mjs';
import { loadConfirmedActions, loadListedShares, buildRightsWindows, isRightsBlocked, buildDividendEvents } from './corporate_actions.mjs';

const DIR = import.meta.dirname;
export const LIQUIDITY_FLOOR = 250000;
// ADV window in sessions. The backtest keeps 250 (spec section 1). Live and paper pass advWin: 60
// (owner, 14 Dec 2026), so the gate looks at the last 60 sessions only.
export const LIQUIDITY_WINDOW = 250;

// EGX legal price grid (owner's rule, 10 Dec 2026): 0.01 EGP at or above 2 EGP, 0.001 EGP below 2.
// Every order price (entry and exit) is snapped to the grid; market values keep the raw close.
export const TICK = (p) => {
  const s = p >= 2 ? 0.01 : 0.001;
  // 1e-9 absorbs binary floating point just below a half tick (1.0005 / 0.001 = 1000.4999...).
  return +(Math.floor(p / s + 0.5 + 1e-9) * s).toFixed(3);
};
export const SPEC = {
  START, SLIP, SLOTS: 10,
  WINDOW: [2017, 2026], TUNE: [2017, 2023], RANK: [2024, 2026],
  // the owner, 2:17-2:23 PM 7 Dec (the current gate set; DECISIONS 230): drawdown tied to the EGX100's own
  // 55.13% on 2017-2023, win rate 40, sample floor 30 closed trades and active in 5 of 7 tune years.
  // "beat the index in 5 of 7" is a COLUMN, not a gate (it stays in beatTune/beatAll/beatRank).
  GATES: { maxDD: 55.13, ddSource: 'index', worstTradePct: -40, maxTrades: 800, meanTradePct: 5, winRate: 40, beatYears: 5, tuneYears: 7, minTrades: 30, activeYears: 5 },
};

export async function loadUniverse(opts = {}) {
  const { tickers } = await loadBarsCached();
  const prepped = [];
  const short = [];
  for (const t of tickers) {
    const st = prepStock(t.bars);
    // allowShort (live/paper only): keep a stock with price data even before the 200-bar warmup,
    // so it is in the universe and reported as thin until it has enough sessions. Such a stock has
    // no indicator state yet (ci = -1, all states zero), so it cannot signal before its warmup is done.
    // The backtest never passes this flag, so its universe and numbers stay unchanged.
    if (!(st.i0 < st.n - 2)) {
      if (!(opts.allowShort && st.n >= 1)) continue;
      st.t = t.t; st.bars = t.bars;
      st.bad = new Uint8Array(st.n);
      if (t.flags) for (let i = 0; i < st.n; i++) if (t.flags.has(st.date[i])) st.bad[i] = 1;
      st.ci = -1;
      short.push(st);
      continue;
    }
    st.t = t.t; st.bars = t.bars;
    st.bad = new Uint8Array(st.n);
    if (t.flags) for (let i = 0; i < st.n; i++) if (t.flags.has(st.date[i])) st.bad[i] = 1;
    st.ci = prepped.length;   // position in state_cache/*.bin, which was written in this exact order
    prepped.push(st);
  }
  const stocks = prepped.concat(short);
  // spec section 1: the 250,000 EGP liquidity floor on the last 250 bars (the owner 1:16 PM, DECISIONS #199).
  // The floor is part of the universe, so it is enforced here, once, for every script.
  const excluded = [];
  const kept = [];
  const floorEgp = opts.floorEgp != null ? opts.floorEgp : LIQUIDITY_FLOOR;
  const pStart = SPEC.WINDOW[0] + '-01-01';
  for (const st of stocks) {
    if (opts.floorPrior) {
      // prior-only floor: traded value over the 250 sessions that END before the sample start.
      // Too few sessions before the start = unknown, and an unknown name is kept, never dropped.
      let end = -1;
      for (let i = 0; i < st.n; i++) if (st.date[i] < pStart) end = i;
      const lo = end - 249;
      if (end < 0 || lo < 0) { st.adv = NaN; st.advUnknown = true; kept.push(st); continue; }
      let v2 = 0;
      for (let i = lo; i <= end; i++) v2 += st.c[i] * st.bars[i][5];
      st.adv = v2 / 250;
      if (floorEgp > 0 && st.adv < floorEgp) { excluded.push({ ticker: st.t, adv: Math.round(st.adv) }); continue; }
      kept.push(st);
      continue;
    }
    const k = Math.min(250, st.n);
    let v = 0;
    for (let i = st.n - k; i < st.n; i++) v += st.c[i] * st.bars[i][5];
    st.adv = k ? v / k : 0;
    if (st.adv < floorEgp) { excluded.push({ ticker: st.t, adv: Math.round(st.adv) }); if (opts.floor === false) kept.push(st); }
    else kept.push(st);
  }
  stocks.length = 0;
  stocks.push(...kept);
  const start = SPEC.WINDOW[0] + '-01-01';
  const set = new Set();
  for (const st of stocks) for (let i = 0; i < st.n; i++) if (st.date[i] >= start) set.add(st.date[i]);
  const cal = [...set].sort();
  const dateIdx = new Map(cal.map((d, i) => [d, i]));
  const G = cal.length;
  const closeG = [];
  for (const st of stocks) {
    const a = new Float64Array(G).fill(NaN);
    for (let i = 0; i < st.n; i++) { const g = dateIdx.get(st.date[i]); if (g !== undefined) a[g] = st.c[i]; }
    let prev = NaN;
    for (let i = 0; i < st.n; i++) if (st.date[i] < start) prev = st.c[i];
    for (let g = 0; g < G; g++) { if (!Number.isFinite(a[g])) a[g] = prev; else prev = a[g]; }
    closeG.push(a);
  }
  const gIdx = stocks.map(st => { const a = new Int32Array(st.n).fill(-1); for (let i = 0; i < st.n; i++) { const g = dateIdx.get(st.date[i]); if (g !== undefined) a[i] = g; } return a; });
  return { stocks, prepped, excluded, cal, dateIdx, closeG, gIdx, G, states: new Map(), egx: loadEgxDaily(), egxYearly: loadEgxYearly() };
}

function loadEgxDaily() {
  const f = path.resolve(DIR, '..', 'backup', 'bench', 'egx100_daily.csv');
  return fs.readFileSync(f, 'utf8').trim().split('\n').slice(1).map(l => { const p = l.split(','); return [p[0].trim(), +p[1]]; }).filter(r => Number.isFinite(r[1]));
}
function loadEgxYearly() {
  const f = path.resolve(DIR, '..', 'backup', 'bench', 'egx100_yearly.json');
  const m = new Map();
  for (const r of JSON.parse(fs.readFileSync(f, 'utf8'))) m.set(r.year, r.ret_pct);
  return m;
}

export function getState(ctx, key) {
  if (ctx.states.has(key)) return ctx.states.get(key);
  const buf = fs.readFileSync(path.join(DIR, 'state_cache', key + '.bin'));
  let off = 0; const all = [];
  for (const st of ctx.prepped) { all.push(new Int8Array(buf.buffer, buf.byteOffset + off, st.n)); off += st.n; }
  if (off !== buf.length) throw new Error('state_cache/' + key + '.bin size ' + buf.length + ' != expected ' + off);
  const arr = ctx.stocks.map(st => st.ci >= 0 ? all[st.ci] : new Int8Array(st.n));   // aligned to ctx.stocks; short names have no state yet
  ctx.states.set(key, arr);
  return arr;
}

// variant 0..6 = that mechanical exit; 7 = the keys' own signal exit (rule all/any); 8 = K2; 9 = all keys.
// The trade set is built exactly as every script built it, so only the money model changes.
// classic exit rules, computed per stock on the fly (variant 17 in tradesFor)
const __classic = new WeakMap();
export function classicExitBars(st, rule) {
  let m = __classic.get(st);
  if (!m) { m = new Map(); __classic.set(st, m); }
  if (m.has(rule)) return m.get(rule);
  const n = st.n, c = st.c, h = st.bars.map(b => b[2]), l = st.bars.map(b => b[3]);
  const sma = (arr, i, k) => { if (i + 1 < k) return null; let s = 0; for (let j = i - k + 1; j <= i; j++) s += arr[j]; return s / k; };
  const out = new Int32Array(n).fill(-1);
  if (rule.startsWith('sma')) {
    const k = +rule.slice(3);
    for (let i = 1; i < n; i++) { const a = sma(c, i, k), b = sma(c, i - 1, k); out[i] = (a !== null && b !== null && c[i] < a && c[i - 1] >= b) ? i : -1; }
  } else if (rule === 'ema21') {
    let prev = c[0]; const e = new Float64Array(n); e[0] = prev; const k = 2 / 22;
    for (let i = 1; i < n; i++) { e[i] = c[i] * k + e[i - 1] * (1 - k); }
    for (let i = 1; i < n; i++) out[i] = (c[i] < e[i] && c[i - 1] >= e[i - 1]) ? i : -1;
  } else if (rule.startsWith('rsi')) {
    const lim = +rule.slice(3);
    let ag = 0, al = 0; const r = new Float64Array(n).fill(50);
    for (let i = 1; i < n; i++) {
      const d = c[i] - c[i - 1], g = d > 0 ? d : 0, ls = d < 0 ? -d : 0;
      if (i <= 14) { ag = (ag * (i - 1) + g) / i; al = (al * (i - 1) + ls) / i; }
      else { ag = (ag * 13 + g) / 14; al = (al * 13 + ls) / 14; }
      r[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
    }
    for (let i = 1; i < n; i++) out[i] = (r[i] < lim && r[i - 1] >= lim) ? i : -1;
  } else if (rule === 'macd') {
    const ema = (k) => { const o = new Float64Array(n); o[0] = c[0]; const a = 2 / (k + 1); for (let i = 1; i < n; i++) o[i] = c[i] * a + o[i - 1] * (1 - a); return o; };
    const e12 = ema(12), e26 = ema(26); const mac = new Float64Array(n), sig = new Float64Array(n);
    for (let i = 0; i < n; i++) mac[i] = e12[i] - e26[i];
    sig[0] = mac[0]; const a = 2 / 10;
    for (let i = 1; i < n; i++) sig[i] = mac[i] * a + sig[i - 1] * (1 - a);
    for (let i = 1; i < n; i++) out[i] = (mac[i] < sig[i] && mac[i - 1] >= sig[i - 1]) ? i : -1;
  } else if (rule === 'low20') {
    for (let i = 0; i < n; i++) {
      if (i < 20) continue;
      let lo = Infinity;
      for (let j = i - 20; j < i; j++) if (l[j] < lo) lo = l[j];
      out[i] = c[i] < lo ? i : -1;
    }
  } else if (rule.startsWith('adx')) {
    const lim = +rule.slice(3);
    const tr = new Float64Array(n), pdm = new Float64Array(n), ndm = new Float64Array(n);
    for (let i = 1; i < n; i++) {
      tr[i] = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
      const up = h[i] - h[i - 1], dn = l[i - 1] - l[i];
      pdm[i] = (up > dn && up > 0) ? up : 0; ndm[i] = (dn > up && dn > 0) ? dn : 0;
    }
    const atr = new Float64Array(n), sp = new Float64Array(n), sn = new Float64Array(n), dx = new Float64Array(n), adx = new Float64Array(n);
    let a14 = 0, p14 = 0, n14 = 0;
    for (let i = 1; i < n; i++) {
      if (i <= 14) { a14 = (a14 * (i - 1) + tr[i]) / i; p14 = (p14 * (i - 1) + pdm[i]) / i; n14 = (n14 * (i - 1) + ndm[i]) / i; }
      else { a14 = (a14 * 13 + tr[i]) / 14; p14 = (p14 * 13 + pdm[i]) / 14; n14 = (n14 * 13 + ndm[i]) / 14; }
      atr[i] = a14; sp[i] = a14 ? 100 * p14 / a14 : 0; sn[i] = a14 ? 100 * n14 / a14 : 0;
      const s = sp[i] + sn[i]; dx[i] = s ? 100 * Math.abs(sp[i] - sn[i]) / s : 0;
      adx[i] = i <= 14 ? dx[i] : (adx[i - 1] * 13 + dx[i]) / 14;
    }
    for (let i = 1; i < n; i++) out[i] = (adx[i] < lim && adx[i - 1] >= lim) ? i : -1;
  }
  m.set(rule, out); return out;
}

export function tradesFor(ctx, { keys, exitKeys = null, rule = 'all', variant = 1, sigExit = false, limitUp = 0.195, deferLockedExit = true, kExit = null, holdBars = null, trailIdx = 4, minHold = 5, maxHold = 60, trailPct = 0.25, closeTrail = false, classic = null, allowLastEntry = false }) {
  const S = keys.map(k => getState(ctx, k));
  // بند 12: يوم استحقاق التوزيع النقدي نقارن بإغلاق أمس ناقص التوزيع (مش بنوقف البيع).
  const divCash = new Map();
  for (const a of loadConfirmedActions(process.env.EGX_CORP_ACTIONS || undefined)) {
    if (a.type === 'cash_dividend' && Number(a.cash_per_share) > 0) divCash.set(a.ticker + '|' + a.ex_date, Number(a.cash_per_share));
  }
  const X = exitKeys ? exitKeys.map(k => getState(ctx, k)) : null;
  const out = [];
  for (let si = 0; si < ctx.stocks.length; si++) {
    const st = ctx.stocks[si], n = st.n, bad = st.bad;
    const A = S.map(a => a[si]);
    let nxS = null, nx2 = null, nx3 = null;
    if ((variant === 7 || variant === 18 || variant === 19) && X) {
      const XX = X.map(a => a[si]);
      const needX = rule === 'all' ? XX.length : 1;
      nxS = new Int32Array(n).fill(-1);
      for (let j = n - 1; j >= 0; j--) { let fl = 0; for (const s of XX) if (s[j] !== 1) fl++; nxS[j] = fl >= needX ? j : (j + 1 < n ? nxS[j + 1] : -1); }
    }
    let nxK = null;
    if (variant === 10) {
      const need = kExit || A.length;
      nxK = new Int32Array(n).fill(-1);
      for (let j = n - 1; j >= 0; j--) { let fl = 0; for (const s of A) if (s[j] !== 1) fl++; nxK[j] = fl >= need ? j : (j + 1 < n ? nxK[j + 1] : -1); }
    }
    if (variant >= 8 && variant !== 10) {
      const N = A.length, K2 = Math.ceil(N / 2);
      nx2 = new Int32Array(n).fill(-1); nx3 = new Int32Array(n).fill(-1);
      for (let j = n - 1; j >= 0; j--) {
        let fl = 0; for (const s of A) if (s[j] !== 1) fl++;
        nx2[j] = fl >= K2 ? j : (j + 1 < n ? nx2[j + 1] : -1);
        nx3[j] = fl >= N ? j : (j + 1 < n ? nx3[j + 1] : -1);
      }
    }
    const i0 = Math.max(1, st.i0);
    const start = Math.max(1, i0 - 1);   // a flip on the bar before the first evaluation bar still enters at i0
    const allAt = j => { for (const s of A) if (s[j] !== 1) return 0; return 1; };
    let nxB = null;
    if (sigExit || variant >= 12) {
      nxB = new Int32Array(n).fill(-1);
      for (let j = n - 1; j >= 0; j--) nxB[j] = allAt(j) !== 1 ? j : (j + 1 < n ? nxB[j + 1] : -1);
    }
    let prev = start - 1 >= 0 ? allAt(start - 1) : 0;
    // allowLastEntry (live/paper only): a signal on the second-to-last bar enters on the last bar and
    // stays OPEN. The backtest keeps the old bound, so its results do not move.
    const endBar = allowLastEntry ? n - 1 : n - 2;
    for (let ii = start; ii < endBar; ii++) {
      const cur = allAt(ii);
      if (cur === 1 && prev !== 1) {
        const e = ii + 1;
        const cash = divCash.get(st.t + '|' + st.bars[e][0]) || 0;
        const prevRef = st.bars[e - 1][4] - cash;
        const upMove = st.bars[e][4] / (prevRef > 0 ? prevRef : st.bars[e - 1][4]) - 1;
        if (!bad[e] && !(limitUp > 0 && upMove >= limitUp)) {
          let x = -1, open = false, xSig = null, xTrail = null;   // xSig/xTrail: diagnostics only, x is unchanged
          if (sigExit) { const a = nxB ? nxB[e] : -1; if (a < 0 || a + 1 >= n) { x = n - 1; open = true; } else x = a + 1; }
          else if (variant < 7) { const r = st.exitsFor(e)[variant]; x = r.x; open = !!r.open; }
          else if (variant === 7) { const a = nxS ? nxS[e] : -1; if (a < 0 || a + 1 >= n) { x = n - 1; open = true; } else x = a + 1; }
          else if (variant === 10) { const a = nxK ? nxK[e] : -1; if (a < 0 || a + 1 >= n) { x = n - 1; open = true; } else x = a + 1; }
          else if (variant === 11) { x = Math.min(e + (holdBars || 20), n - 1); open = x === n - 1; }
          else if (variant === 19) {
            const a1 = nxB ? nxB[e] : -1;
            const sbar = (a1 < 0 || a1 + 1 >= n) ? n - 1 : a1 + 1;
            const a2 = nxS ? nxS[e] : -1;
            const kbar = (a2 < 0 || a2 + 1 >= n) ? n - 1 : a2 + 1;
            const pct = trailPct || 0.25;
            let pk = st.bars[e][2], tb = n - 1;
            for (let j = e + 1; j < n; j++) {
              if (j > e + 1 && st.bars[j - 1][2] > pk) pk = st.bars[j - 1][2];
              if (st.bars[j][3] <= pk * (1 - pct)) { tb = Math.min(j + 1, n - 1); break; }
            }
            x = Math.min(sbar, kbar, tb); open = x === n - 1;
          }
          else if (variant === 18) {
            const a1 = nxB ? nxB[e] : -1;
            const sbar = (a1 < 0 || a1 + 1 >= n) ? n - 1 : a1 + 1;
            const a2 = nxS ? nxS[e] : -1;
            const kbar = (a2 < 0 || a2 + 1 >= n) ? n - 1 : a2 + 1;
            x = Math.min(sbar, kbar); open = x === n - 1;
          }
          else if (variant === 20) {
            // latched exit, owner's idea 11 Dec 2026: every key only has to flip OFF once, in any order,
            // and the memory of that flip is kept. Exit at the first session after the last key has flipped.
            const need = A.length; const seen = new Uint8Array(need);
            let tb = n - 1;
            for (let j = e; j < n; j++) {
              let all = 1;
              for (let k = 0; k < need; k++) { if (!seen[k] && A[k][j] !== 1) seen[k] = 1; if (!seen[k]) all = 0; }
              if (all) { tb = Math.min(j + 1, n - 1); break; }
            }
            x = tb; open = x === n - 1;
          }
          else if (variant === 21) {
            // latched key exit OR 25% trailing stop, first one wins (owner, 11 Dec 2026).
            const need = A.length; const seen = new Uint8Array(need);
            let lb = n - 1;
            for (let j = e; j < n; j++) {
              let all = 1;
              for (let k = 0; k < need; k++) { if (!seen[k] && A[k][j] !== 1) seen[k] = 1; if (!seen[k]) all = 0; }
              if (all) { lb = Math.min(j + 1, n - 1); break; }
            }
            const pct21 = trailPct || 0.25;
            let pk21 = st.bars[e][2], tb21 = n - 1;
            for (let j = e + 1; j < n; j++) {
              if (j > e + 1 && st.bars[j - 1][2] > pk21) pk21 = st.bars[j - 1][2];
              if (st.bars[j][3] <= pk21 * (1 - pct21)) { tb21 = Math.min(j + 1, n - 1); break; }
            }
            x = Math.min(lb, tb21); open = x === n - 1;
          }
          else if (variant === 17) {
            const arr = classicExitBars(st, classic || 'sma50');
            let tb = n - 1;
            for (let j = e; j < n; j++) if (arr[j] >= 0 && arr[j] >= e) { tb = Math.min(arr[j] + 1, n - 1); break; }
            x = tb; open = x === n - 1;
          }
          else if (variant === 15 || variant === 16) {
            const pct = trailPct || 0.25;
            let pk = st.bars[e][2], tb = n - 1;
            for (let j = e + 1; j < n; j++) {
              if (j > e + 1 && st.bars[j - 1][2] > pk) pk = st.bars[j - 1][2];
              const hit = closeTrail ? st.c[j] <= pk * (1 - pct) : st.bars[j][3] <= pk * (1 - pct);
              if (hit) { tb = Math.min(j + 1, n - 1); break; }
            }
            if (variant === 16) {
              const a = nxB ? nxB[e] : -1;
              const sbar = (a < 0 || a + 1 >= n) ? n - 1 : a + 1;
              x = Math.min(sbar, tb);
              xSig = sbar; xTrail = tb;
            } else x = tb;
            open = x === n - 1;
          }
          else if (variant === 12 || variant === 13 || variant === 14) {
            const a = nxB ? nxB[e] : -1;
            const sbar = (a < 0 || a + 1 >= n) ? n - 1 : a + 1;
            if (variant === 12) { const r = st.exitsFor(e)[trailIdx || 4]; x = Math.min(sbar, r.x); }
            else if (variant === 13) { x = Math.min(n - 1, Math.max(sbar, e + (minHold || 5))); }
            else { x = Math.max(e + 1, Math.min(sbar, e + (maxHold || 60))); }
            open = x === n - 1;
          }
          else { const arr = variant === 8 ? nx2 : nx3; const a = arr[e]; if (a < 0 || a + 1 >= n) { x = n - 1; open = true; } else x = a + 1; }
          if (deferLockedExit) { const b = st.bars; while (x < n - 1 && b[x][2] === b[x][3]) x++; }
          if (x === n - 1) open = true;
          if (!bad[x]) out.push({ si, e, x, open, xSig, xTrail });
        }
      }
      prev = cur;
    }
  }
  return out;
}

// ---- optional portfolio variants used by portfolio_study.mjs. All are off unless opts ask for them,
// so every existing caller and the canonical measurement are unchanged.
function ensureAtr(ctx) {
  if (ctx.__atr) return ctx.__atr;
  ctx.__atr = ctx.stocks.map(st => {
    const n = st.n, tr = new Float64Array(n), atr = new Float64Array(n);
    for (let i = 1; i < n; i++) { const h = st.bars[i][2], l = st.bars[i][3], pc = st.c[i - 1]; tr[i] = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)); }
    let s2 = 0;
    for (let i = 1; i < n; i++) { s2 += tr[i]; if (i > 14) s2 -= tr[i - 14]; atr[i] = i >= 14 ? s2 / 14 : tr[i]; }
    return atr;
  });
  return ctx.__atr;
}
// prior=true: the window ENDS at i-1, so the session being traded never enters its own ADV.
// win = sessions in the average (default LIQUIDITY_WINDOW = 250; live/paper pass 60).
function ensureAdv(ctx, prior = false, win = LIQUIDITY_WINDOW) {
  const key = (prior ? '__advPrior' : '__adv') + win;
  if (ctx[key]) return ctx[key];
  ctx[key] = ctx.stocks.map(st => {
    const n = st.n, a = new Float64Array(n), v = st.bars;
    if (prior) {
      let s2 = 0;
      for (let i = 0; i < n; i++) {
        a[i] = i >= win ? s2 / win : NaN;
        s2 += st.c[i] * v[i][5];
        if (i >= win) s2 -= st.c[i - win] * v[i - win][5];
      }
      return a;
    }
    let s2 = 0;
    for (let i = 0; i < n; i++) {
      s2 += st.c[i] * v[i][5];
      if (i >= win) s2 -= st.c[i - win] * v[i - win][5];
      a[i] = i >= win - 1 ? s2 / win : NaN;
    }
    return a;
  });
  return ctx[key];
}
// 60-session annualized volatility of daily close-to-close returns (Pally v4 component).
// Optional, used only when simulate({sizing:'invvol'}) asks for it; existing callers are unchanged.
function ensureVol(ctx, win = 60) {
  const key = '__vol' + win;
  if (ctx[key]) return ctx[key];
  ctx[key] = ctx.stocks.map(st => {
    const n = st.n, c = st.c, a = new Float64Array(n).fill(NaN);
    for (let i = win; i < n; i++) {
      let s = 0, s2 = 0;
      for (let j = i - win + 1; j <= i; j++) {
        const r = c[j - 1] > 0 ? c[j] / c[j - 1] - 1 : 0;
        s += r; s2 += r * r;
      }
      const mean = s / win, v = (s2 - win * mean * mean) / (win - 1);
      if (v > 0) a[i] = Math.sqrt(v) * Math.sqrt(252);
    }
    return a;
  });
  return ctx[key];
}
function ensureG2I(ctx) {
  if (ctx.__g2i) return ctx.__g2i;
  ctx.__g2i = ctx.stocks.map((st, si) => {
    const a = new Int32Array(ctx.G).fill(-1), gi = ctx.gIdx[si];
    for (let i = 0; i < st.n; i++) { const g = gi[i]; if (g >= 0) a[g] = i; }
    return a;
  });
  return ctx.__g2i;
}

// L2 breadth (the owner, 8 Dec 4:58 PM): cap = round(SLOTS x breadth), where breadth = the share of the
// eligible universe (ctx.stocks, i.e. AFTER the 250,000 EGP liquidity floor) whose own close is above
// its own K-session MA on that session. Evaluated at entry time, floored at 0, capped at SLOTS.
// Default-off: only runs when opts.marketFilter.form === 'breadth'.
export function ensureBreadth(ctx, K = 50) {
  const key = '__breadth' + K;
  if (ctx[key]) return ctx[key];
  const G = ctx.G;
  const breadth = new Float64Array(G), cap = new Float64Array(G);
  const cnt = new Int32Array(G), hit = new Int32Array(G);
  for (let si = 0; si < ctx.stocks.length; si++) {
    const st = ctx.stocks[si], c = st.c, gi = ctx.gIdx[si];
    let sum = 0;
    for (let i = 0; i < st.n; i++) {
      sum += c[i];
      if (i >= K) sum -= c[i - K];
      if (i < K - 1) continue;
      const g = gi[i]; if (g < 0) continue;
      cnt[g]++; if (c[i] > sum / K) hit[g]++;
    }
  }
  for (let g = 0; g < G; g++) {
    const b = cnt[g] ? hit[g] / cnt[g] : 0;
    breadth[g] = b;
    cap[g] = Math.max(0, Math.min(SPEC.SLOTS, Math.round(SPEC.SLOTS * b)));
  }
  ctx[key] = { breadth, cap, counted: cnt };
  return ctx[key];
}

export function simulate(ctx, trades, opts = {}) {
  const { cal, closeG, gIdx, G } = ctx;
  const fixedSize = opts.fixedSize || 0;
  const noSlots = !!opts.noSlots;
  const feePct = opts.feePct || 0, feeFlat = opts.feeFlat || 0;
  const fee = x => (feePct ? x * feePct : 0) + (feeFlat || 0);
  const SLOTS = opts.slots || SPEC.SLOTS;
  const byEntry = new Map();
  for (const t of trades) {
    const g = gIdx[t.si][t.e];
    if (g < 0) continue;
    t.entryG = g; t.exitG = gIdx[t.si][t.x];
    if (!byEntry.has(g)) byEntry.set(g, []);
    byEntry.get(g).push(t);
  }
  const RANK = opts.rank || 'alpha';
  // advWin: sessions in the ADV average. 250 = backtest default, 60 = live/paper (owner, 14 Dec 2026).
  const advWin = opts.advWin != null && opts.advWin > 0 ? opts.advWin : LIQUIDITY_WINDOW;
  const SEED = (opts.seed | 0) >>> 0;   // added 11 Dec 2026: 'seeded' rank = the 'random' hash with a chosen seed, for Monte Carlo of the slot lottery
  let advTable = null;
  if (RANK === 'liq') advTable = ensureAdv(ctx, !!opts.advPrior, advWin);
  let atrTable = null;
  if (RANK === 'lowatr' || RANK === 'highatr') atrTable = ensureAtr(ctx);
  const scoreOf = (t) => {
    const st = ctx.stocks[t.si];
    if (RANK === 'mom') { // 60-session return up to the entry bar
      const i = t.e; const j = i - 60;
      if (i < 0 || j < 0 || !(st.c[j] > 0)) return -Infinity;
      return st.c[i] / st.c[j] - 1;
    }
    if (RANK === 'liq') { const i = t.e; const a = advTable[t.si]; if (i < 0 || !a) return -Infinity; const v = a[i]; return Number.isFinite(v) ? v : -Infinity; }
    if (RANK === 'lowmom') { const i = t.e; const j = i - 20; if (i < 0 || j < 0 || !(st.c[j] > 0)) return -Infinity; return -(st.c[i] / st.c[j] - 1); }
    if (RANK === 'lowatr') { const i = t.e; const a = atrTable[t.si]; if (i < 0 || !a || !(st.c[i] > 0)) return -Infinity; const v = a[i] / st.c[i]; return Number.isFinite(v) ? -v : -Infinity; }
    if (RANK === 'highatr') { const i = t.e; const a = atrTable[t.si]; if (i < 0 || !a || !(st.c[i] > 0)) return -Infinity; const v = a[i] / st.c[i]; return Number.isFinite(v) ? v : -Infinity; }
    if (RANK === 'cheap') { const i = t.e; const c0 = st.c[i]; return Number.isFinite(c0) ? -c0 : -Infinity; }
    if (RANK === 'prof') {
      // winner profile from the 49k-trade study (11 Dec 2026): near the 200-day high, volume 2x its 20-day
      // average, and a cheap share price. Used as a tie-break for the 10 slots, never as an entry filter.
      const i = t.e; if (i < 199) return -Infinity;
      let hi = 0, s20 = 0;
      for (let j = i - 199; j <= i; j++) if (st.c[j] > hi) hi = st.c[j];
      for (let j = i - 19; j <= i; j++) s20 += st.c[j] * st.bars[j][5];
      const volx = (st.c[i] * st.bars[i][5]) / ((s20 / 20) || 1);
      const near = st.c[i] / hi - 1;
      return (near >= -0.05 ? 100 : 0) + (volx >= 2 ? 50 : 0) + Math.min(volx, 10) * 5 - st.c[i] * 0.1;
    }
    if (RANK === 'seeded') { let h = SEED || 1; const key = st.t + '|' + t.e; for (let q = 0; q < key.length; q++) h = (h * 31 + key.charCodeAt(q)) % 1000000007; return h; }
    if (RANK === 'random') { let h = 0; const key = st.t + '|' + t.e; for (let q = 0; q < key.length; q++) h = (h * 31 + key.charCodeAt(q)) % 1000000007; return h; }
    if (RANK === 'momliq') {
      const i = t.e; const j = i - 60;
      if (i < 0 || j < 0 || !(st.c[j] > 0)) return -Infinity;
      return st.c[i] / st.c[j] - 1;
    }
    if (RANK === 'mom121') {
      // Pally v4 momentum 12-1, evaluated on the signal bar (the bar before entry):
      // close(i-21) / close(i-252) - 1. Optional; off unless a caller asks for it.
      const i = t.e - 1; const base = i - 252, skip = i - 21;
      if (i < 0 || base < 0 || skip < 0 || !(st.c[base] > 0)) return -Infinity;
      return st.c[skip] / st.c[base] - 1;
    }
    return 0;
  };
  for (const list of byEntry.values()) {
    if (RANK === 'alpha') list.sort((a, b) => (ctx.stocks[a.si].t < ctx.stocks[b.si].t ? -1 : ctx.stocks[a.si].t > ctx.stocks[b.si].t ? 1 : 0));
    else list.sort((a, b) => { const d = scoreOf(b) - scoreOf(a); if (d !== 0 && Number.isFinite(d)) return d; return (ctx.stocks[a.si].t < ctx.stocks[b.si].t ? -1 : 1); });
  }
  const eq = new Float64Array(G), inv = new Float64Array(G), openCounts = new Uint16Array(G);
  let cash = SPEC.START;
  const open = [], closed = [];
  const blocked = { slots: 0, cash: 0, dup: 0, same: 0, market: 0, univ: 0, rights: 0, total: 0, list: [] };
  const maxPer = opts.maxPerTicker != null ? opts.maxPerTicker : (opts.onePerTicker ? 1 : 0);
  const openCount = new Map();
  const sizing = opts.sizing || null;
  const sizeMulMin = opts.sizeMulMin != null ? opts.sizeMulMin : 0.5;
  const sizeMulMax = opts.sizeMulMax != null ? opts.sizeMulMax : 2.5;
  const sameTicker = opts.sameTicker || null;
  const mf = opts.marketFilter || null;
  const slotsBelow = mf && mf.slotsBelow != null ? mf.slotsBelow : Math.max(1, Math.floor(SLOTS / 2));
  let mfBelow = null, mfBelow2 = null;
  if (mf) {
    const idx = new Float64Array(G);
    let p2 = 0, last = NaN;
    for (let g = 0; g < G; g++) {
      while (p2 < ctx.egx.length && ctx.egx[p2][0] <= cal[g]) { last = ctx.egx[p2][1]; p2++; }
      idx[g] = last;
    }
    const belowOf = k => {
      const b = new Uint8Array(G);
      if (mf.warm) { //WARM_PATCH: rolling MA from the FULL index series, including pre-2017 sessions,
        // so the first k sessions of the calendar are not left unfiltered.
        const ser = ctx.egx, M = ser.length;
        const ma = new Float64Array(M); let s2 = 0;
        for (let i = 0; i < M; i++) { s2 += ser[i][1]; if (i >= k) s2 -= ser[i - k][1]; if (i >= k - 1) ma[i] = s2 / k; }
        let p = 0, lastMA = NaN;
        for (let g = 0; g < G; g++) { while (p < M && ser[p][0] <= cal[g]) { lastMA = ma[p]; p++; } b[g] = Number.isFinite(lastMA) && idx[g] < lastMA ? 1 : 0; }
        return b;
      }
      for (let g = k; g < G; g++) { let s2 = 0; for (let q = g - k + 1; q <= g; q++) s2 += idx[q]; b[g] = idx[g] < s2 / k ? 1 : 0; }
      return b;
    };
    mfBelow = belowOf(mf.ma);
    if (mf.ma2 != null) mfBelow2 = belowOf(mf.ma2);
  }
  const idx0Of = (() => {
    const a = new Float64Array(G); let p4 = 0, last = NaN;
    for (let g = 0; g < G; g++) { while (p4 < ctx.egx.length && ctx.egx[p4][0] <= cal[g]) { last = ctx.egx[p4][1]; p4++; } a[g] = last; }
    return g => a[g];
  })();
  // BRAKE_PATCH: risk-off mode. When the EGX index closes below its k-session average,
  // close every open position at the next session's close and take no new entries while it stays below.
  let brakeBelow = null;
  if (opts.brake && opts.brake.ma) {
    const k = opts.brake.ma;
    const ser = ctx.egx, M = ser.length;
    const ma = new Float64Array(M); let s3 = 0;
    for (let i = 0; i < M; i++) { s3 += ser[i][1]; if (i >= k) s3 -= ser[i - k][1]; if (i >= k - 1) ma[i] = s3 / k; }
    brakeBelow = new Uint8Array(G);
    const need = opts.brake.need || 1, buf = opts.brake.buf || 0;
    let p3 = 0, lastMA = NaN, run = 0;
    for (let g = 0; g < G; g++) { while (p3 < M && ser[p3][0] <= cal[g]) { lastMA = ma[p3]; p3++; }
      const below = Number.isFinite(lastMA) && idx0Of(g) < lastMA * (1 - buf);
      run = below ? run + 1 : 0;
      brakeBelow[g] = run >= need ? 1 : 0; }
  }
  const capG = mf && mf.form === 'breadth' ? ensureBreadth(ctx, mf.ma || 50).cap : null;
  const liqCap = opts.liqCap != null && opts.liqCap > 0 ? opts.liqCap : null;
  // liqFloorEgp: hard liquidity gate for the live/paper universe (owner, 13 Dec 2026).
  // A signal whose own average traded value (advWin sessions, 60 in live/paper) is below the floor is
  // BLOCKED and named, so the page can say "سيولة أقل من 250 ألف". Default off: the backtest keeps its
  // own universe.
  const liqFloorEgp = opts.liqFloorEgp != null && opts.liqFloorEgp > 0 ? opts.liqFloorEgp : null;
  // point-in-time universe (rolling eligibility): Map<date, Set<ticker>>, checked on the entry bar.
  const eligSets = opts.eligSets || null;
  const advAll = liqCap || liqFloorEgp ? ensureAdv(ctx, !!opts.advPrior, advWin) : null;
  const g2iL = advAll ? ensureG2I(ctx) : null;
  const liq = { entries: 0, constrained: 0, smaller: 0, sumRatioConstrained: 0, sumRatioAll: 0, blockedLiq: 0, sumSize0: 0, sumSize: 0 };
  const atrAll = sizing === 'atr' ? ensureAtr(ctx) : null;
  const invVolAll = sizing === 'invvol' ? ensureVol(ctx, 60) : null;
  // بند 12: إجراءات الشركات المؤكدة فقط. غياب الملف/الخطأ = مفيش تعديل (زي السلوك القديم).
  const corpActions = opts.corporateActions || loadConfirmedActions(opts.corporateActionsPath || process.env.EGX_CORP_ACTIONS || undefined);
  const rightsWins = buildRightsWindows(corpActions, cal, opts.listedShares || loadListedShares());
  const divEvents = buildDividendEvents(corpActions);
  const divExByDay = new Map();
  for (const e of divEvents) {
    const exIdx = cal.indexOf(e.exDate);
    let payIdx = cal.indexOf(e.paymentDate);
    if (exIdx >= 0 && payIdx < 0) { payIdx = cal.findIndex(d => d >= e.paymentDate); }
    if (exIdx < 0 || payIdx < 0) continue;
    if (!divExByDay.has(exIdx)) divExByDay.set(exIdx, []);
    divExByDay.get(exIdx).push({ ...e, payIdx });
  }
  const g2i = sizing === 'atr' || sizing === 'invvol' ? ensureG2I(ctx) : null;
  const medAtr = new Float64Array(G).fill(NaN);
  const medVol = new Float64Array(G).fill(NaN);
  const medianVolG = g => {
    if (Number.isFinite(medVol[g])) return medVol[g];
    const vals = [];
    for (let si = 0; si < ctx.stocks.length; si++) {
      const i = g2i[si][g]; if (i < 0) continue;
      const v = invVolAll[si][i]; if (v > 0 && Number.isFinite(v)) vals.push(v);
    }
    vals.sort((x, y) => x - y);
    const v = vals.length ? (vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2) : NaN;
    medVol[g] = v; return v;
  };
  const medianAtrPct = g => {
    if (Number.isFinite(medAtr[g])) return medAtr[g];
    const vals = [];
    for (let si = 0; si < ctx.stocks.length; si++) {
      const i = g2i[si][g]; if (i < 14) continue;
      const a = atrAll[si][i], c = ctx.stocks[si].c[i];
      if (a > 0 && c > 0) vals.push(a / c);
    }
    vals.sort((x, y) => x - y);
    const v = vals.length ? (vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2) : NaN;
    medAtr[g] = v; return v;
  };
  const markTo = g => { let v = 0; for (const p of open) v += p.shares * closeG[p.si][g]; return v; };
  // fromDate: start a fresh account on the first session on or after that date (live/paper reads it from
  // docs/portfolio.json). Sessions before it stay flat cash, and an entry whose signal bar is before the
  // start session is ignored, so the first day is flat 100,000 cash with no old positions.
  let gStart = 0;
  if (opts.fromDate) { const i = cal.findIndex(d => d >= opts.fromDate); gStart = i < 0 ? G : i; }
  const divReceivables = new Map(); // payIdx -> total cash
  for (let g = 0; g < G; g++) {
    if (g < gStart) { eq[g] = cash; inv[g] = 0; continue; }
    // استحقاق التوزيع النقدي: المراكز المفتوحة قبل بداية يوم الاستحقاق فقط، والكاش يوم الدفع.
    const divEx = divExByDay.get(g);
    if (divEx) {
      for (const e of divEx) {
        let qty = 0;
        for (const p of open) if (p.ticker === e.ticker) qty += p.shares;
        if (qty > 0) divReceivables.set(e.payIdx, (divReceivables.get(e.payIdx) || 0) + qty * e.cash);
      }
    }
    if (divReceivables.has(g)) {
      cash += divReceivables.get(g);
      divReceivables.delete(g);
    }
    if (brakeBelow && g > 0 && brakeBelow[g - 1] && !(opts.brake && opts.brake.entryOnly)) {
      const keepFrac = opts.brake.partial != null ? 1 - opts.brake.partial : 0;
      for (let i = open.length - 1; i >= 0; i--) {
        const p = open[i];
        const px = opts.tick === false ? closeG[p.si][g] * (1 - SPEC.SLIP) : TICK(closeG[p.si][g] * (1 - SPEC.SLIP));
        const sellShares = keepFrac > 0 ? p.shares * (1 - keepFrac) : p.shares;
        const proceeds = sellShares * px - fee(sellShares * px);
        cash += proceeds;
        closed.push({ ...p, shares: sellShares, proceeds, pct: (px / p.entryPx - 1) * 100, closeDate: cal[g], closeYear: +cal[g].slice(0, 4), brake: true, brakePartial: keepFrac > 0 });
        if (keepFrac > 0) p.shares -= sellShares;
        else {
          open.splice(i, 1);
          if (maxPer) openCount.set(p.ticker, Math.max(0, (openCount.get(p.ticker) || 0) - 1));
        }
      }
    }
    // partial profit: sell a slice once the price is up opts.partial.at, let the rest run (added 11 Dec 2026)
    if (opts.partial) {
      for (const p of open) {
        if (p.halfG === g && p.shares > 0) {
          const px1 = TICK(closeG[p.si][g] * (1 - SPEC.SLIP));
          let sellShares = p.shares * p.halfFrac;
          if (opts.wholeShares) sellShares = Math.max(1, Math.round(sellShares));
          if (sellShares > 0 && sellShares < p.shares) {
            const proceeds = sellShares * px1 - fee(sellShares * px1);
            cash += proceeds;
            closed.push({ ...p, shares: sellShares, proceeds, pct: (px1 / p.entryPx - 1) * 100, closeDate: cal[g], closeYear: +cal[g].slice(0, 4), partial: true });
            p.shares -= sellShares;
          }
        }
      }
    }
    for (let i = open.length - 1; i >= 0; i--) {
      const p = open[i];
      // An open position whose exit bar is the last calendar bar is not sold before the
      // last bar's entries: it is still held and must keep its slot. The final loop below
      // records it as open at the same mark, so backtest equity and trade statistics do not move.
      if (p.exitG === g && !(p.open && g === G - 1)) {
        const proceeds = p.shares * p.exitPx - fee(p.shares * p.exitPx);
        cash += proceeds;
        closed.push({ ...p, proceeds, pct: (p.exitPx / p.entryPx - 1) * 100, closeDate: cal[g], closeYear: +cal[g].slice(0, 4) });
        open.splice(i, 1);
        if (maxPer) openCount.set(p.ticker, Math.max(0, (openCount.get(p.ticker) || 0) - 1));
      }
    }
    const list = byEntry.get(g);
    if (list) for (const t of list) {
      const st = ctx.stocks[t.si];
      // A fresh account (fromDate) never opens a trade whose signal was generated before its first session.
      if (gStart > 0 && (t.e <= 0 || gIdx[t.si][t.e - 1] < gStart)) continue;
      if (brakeBelow && brakeBelow[g]) { blocked.brake = (blocked.brake || 0) + 1; blocked.total++; blocked.list.push({ ticker: st.t, date: cal[g], why: 'brake' }); t.blocked = 'brake'; continue; }
      if (isRightsBlocked(rightsWins, st.t, cal[g])) { blocked.rights = (blocked.rights || 0) + 1; blocked.total++; blocked.list.push({ ticker: st.t, date: cal[g], why: 'rights' }); t.blocked = 'rights'; continue; }
      if (eligSets) {
        const es = eligSets.get(cal[g]);
        if (!es || !es.has(st.t)) { blocked.univ++; blocked.total++; blocked.list.push({ ticker: st.t, date: cal[g], why: 'univ' }); t.blocked = 'univ'; continue; }
      }
      const px = opts.tick === false ? st.c[t.e] * (1 + SPEC.SLIP) : TICK(st.c[t.e] * (1 + SPEC.SLIP));
      const equityNow = cash + markTo(g);
      // sizeDiv (default SPEC.SLOTS): how many equal parts the entry notional is split into.
      // Default-off, so every existing caller keeps equityNow / 10.
      const size0 = fixedSize || equityNow / (opts.sizeDiv || SPEC.SLOTS);
      let size = size0;
      if (mf && mf.form === 'stop' && mfBelow[g]) { blocked.market++; blocked.total++; blocked.list.push({ ticker: st.t, date: cal[g], why: 'market', stage: 'ma' }); t.blocked = 'market'; continue; }
      if (mf && mf.form === 'staged' && mfBelow2 && mfBelow2[g]) { blocked.market++; blocked.total++; blocked.list.push({ ticker: st.t, date: cal[g], why: 'market', stage: 'slow' }); t.blocked = 'market'; continue; }
      const op = open.find(p2 => p2.ticker === st.t) || null;
      if (sameTicker === 'winnerOnly' && op) {
        const cur = ctx.closeG[op.si][g];
        if (!(cur > op.entryPx)) { blocked.same++; blocked.total++; blocked.list.push({ ticker: st.t, date: cal[g], why: 'same_notwinning', openEntry: op.entryDate }); t.blocked = 'same'; continue; }
      }
      if (sizing === 'atr') {
        const i = g2i[t.si][g], a = i >= 14 ? atrAll[t.si][i] : 0, c = i >= 0 ? st.c[i] : 0, m = medianAtrPct(g);
        if (a > 0 && c > 0 && Number.isFinite(m)) size = Math.min(sizeMulMax * size0, Math.max(sizeMulMin * size0, size0 * (m / (a / c))));
      }
      if (sizing === 'invvol') {
        // inverse-volatility weight relative to the cross-section median, clipped to [sizeMulMin, sizeMulMax].
        const i = g2i[t.si][g], v = i >= 0 ? invVolAll[t.si][i] : NaN, m = medianVolG(g);
        if (v > 0 && Number.isFinite(m)) size = Math.min(sizeMulMax * size0, Math.max(sizeMulMin * size0, size0 * (m / v)));
      }
      if (sameTicker === 'half' && op) size = size * 0.5;
      if (opts.sizeAbsMin != null && size < opts.sizeAbsMin) size = opts.sizeAbsMin;
      if (opts.sizeAbsMax != null && size > opts.sizeAbsMax) size = opts.sizeAbsMax;
      // maxWeight (default off): cap one position's notional at a share of the portfolio value at entry.
      if (opts.maxWeight && size > equityNow * opts.maxWeight) size = equityNow * opts.maxWeight;
      let liqHit = false, liqCapAbs = Infinity;
      if (advAll) {
        const iL = g2iL[t.si][g];
        const adv = iL >= 0 ? advAll[t.si][iL] : NaN;
        if (liqFloorEgp && !(Number.isFinite(adv) && adv >= liqFloorEgp)) {
          blocked.liqfloor = (blocked.liqfloor || 0) + 1; blocked.total++;
          blocked.list.push({ ticker: st.t, date: cal[g], why: 'liqfloor', adv: Number.isFinite(adv) ? Math.round(adv) : null });
          t.blocked = 'liqfloor'; continue;
        }
        if (liqCap) {
          liqCapAbs = Number.isFinite(adv) && adv > 0 ? liqCap * adv : 0;
          if (!(liqCapAbs > 0)) { liq.blockedLiq++; blocked.cash++; blocked.total++; blocked.list.push({ ticker: st.t, date: cal[g], why: 'liq' }); t.blocked = 'liq'; continue; }
          if (liqCapAbs < size) { liqHit = true; size = liqCapAbs; }
        }
      }
      if (maxPer && (openCount.get(st.t) || 0) >= maxPer) { const op = open.find(p2 => p2.ticker === st.t); blocked.dup++; blocked.total++; blocked.list.push({ ticker: st.t, date: cal[g], why: 'dup', openEntry: op ? op.entryDate : null }); t.blocked = 'dup'; continue; }
      const capNow = capG ? capG[g] : (((mf && mf.form === 'slots' && mfBelow[g]) || (mf && mf.form === 'staged' && mfBelow[g] && !(mfBelow2 && mfBelow2[g]))) ? slotsBelow : SLOTS);
      if (!noSlots && open.length >= capNow) {
        if (capNow <= 0) blocked.market++; else blocked.slots++;
        blocked.total++; blocked.list.push({ ticker: st.t, date: cal[g], why: 'slot', cap: capNow }); t.blocked = 'slot'; continue;
      }
      // fillMin: if cash on hand covers at least this share of the target position, buy with all the cash
      if (!noSlots && opts.fillMin != null && cash < size && cash >= size * opts.fillMin) size = cash;
      if (!noSlots && cash < size) { blocked.cash++; blocked.total++; blocked.list.push({ ticker: st.t, date: cal[g], why: 'cash' }); t.blocked = 'cash'; continue; }
      if (liqCap) {
        liq.entries++; liq.sumSize0 += size0; liq.sumSize += size;
        liq.sumRatioAll += size / size0;
        if (liqHit) { liq.constrained++; liq.sumRatioConstrained += size / size0; }
        if (size < size0 * (1 - 1e-12)) liq.smaller++;
      }
      // wholeShares: buy a whole number of shares, keep the remainder in cash
      let shOut = size, shQty = size / px;
      if (opts.wholeShares) { shQty = Math.floor(size / px); shOut = shQty * px; }
      cash -= shOut + fee(shOut);
      if (maxPer) openCount.set(st.t, (openCount.get(st.t) || 0) + 1);
      open.push({ si: t.si, ticker: st.t, entryG: g, exitG: t.exitG, entryDate: cal[g], entryYear: +cal[g].slice(0, 4), entryPx: px, outlay: shOut, shares: shQty, exitPx: opts.tick === false ? st.c[t.x] * (1 - SPEC.SLIP) : TICK(st.c[t.x] * (1 - SPEC.SLIP)), open: !!t.open, trade: t });
      if (opts.partial) {
        const op2 = open[open.length - 1];
        const target = st.c[t.e] * (1 + (opts.partial.at || 0.2));
        let hg = -1;
        for (let g2 = g + 1; g2 < t.exitG; g2++) { const c2 = closeG[t.si] ? closeG[t.si][g2] : undefined; if (c2 != null && c2 >= target) { hg = g2; break; } }
        op2.halfG = hg; op2.halfFrac = opts.partial.frac != null ? opts.partial.frac : 0.5;
      }
    }
    eq[g] = cash + markTo(g);
    inv[g] = eq[g] - cash;
    openCounts[g] = open.length;
  }
  for (const p of open) {
    const proceeds = p.shares * p.exitPx - fee(p.shares * p.exitPx);
    closed.push({ ...p, proceeds, pct: (p.exitPx / p.entryPx - 1) * 100, closeDate: cal[G - 1], closeYear: +cal[G - 1].slice(0, 4), open: true });
  }
  return {
    eq, inv, closed, blocked, cal, G, capG, liq, openCounts,
    openPositions: open.map(p => ({ ...p })),
    maxOpen: openCounts.reduce((m, v) => Math.max(m, v), 0),
  };
}

function yearMarks(cal) {
  const m = new Map();
  for (let g = 0; g < cal.length; g++) {
    const y = +cal[g].slice(0, 4);
    if (!m.has(y)) m.set(y, { first: g, last: g }); else m.get(y).last = g;
  }
  return m;
}
function ddOf(eq, g0, g1, base) {
  let peak = Number.isFinite(base) ? base : eq[g0], dd = 0;
  for (let g = g0; g <= g1; g++) { const e = eq[g]; if (e > peak) peak = e; const d = (peak - e) / peak; if (d > dd) dd = d; }
  return dd * 100;
}
function daysBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 86400000); }
function underPeak(cal, eq, g0, g1, base) {
  let peak = Number.isFinite(base) ? base : eq[g0], peakG = g0, best = 0, bestEnd = null;
  for (let g = g0; g <= g1; g++) if (eq[g] >= peak) {
    if (g > peakG) { const d = daysBetween(cal[peakG], cal[g]); if (d > best) { best = d; bestEnd = cal[g]; } }
    peak = eq[g]; peakG = g;
  }
  const openGap = eq[g1] < peak ? daysBetween(cal[peakG], cal[g1]) : 0;
  return { days: best, recoveredAt: bestEnd, openDays: openGap };
}

export function metrics(ctx, sim, win = SPEC.WINDOW, opts2 = {}) {
  const { cal, G } = ctx;
  const ym = yearMarks(cal);
  const winStart = ym.get(win[0]) ? ym.get(win[0]).first : 0;
  const winEnd = ym.get(win[1]) ? ym.get(win[1]).last : G - 1;
  const years = [...ym.keys()].filter(y => y >= win[0] && y <= win[1]).sort((a, b) => a - b);
  const perYear = [];
  for (const y of years) {
    const m = ym.get(y), prev = ym.get(y - 1);
    const opening = prev ? sim.eq[prev.last] : SPEC.START;
    perYear.push({ year: y, ret: (sim.eq[m.last] / opening - 1) * 100, closing: sim.eq[m.last], opening });
  }
  const startBase = ym.get(win[0] - 1) ? sim.eq[ym.get(win[0] - 1).last] : SPEC.START;
  const lastEq = sim.eq[winEnd];
  const cum = (lastEq / startBase - 1) * 100;
  const elapsedDays = Math.max(1, daysBetween(cal[winStart], cal[winEnd]));
  const geo = (Math.pow(lastEq / startBase, 365.25 / elapsedDays) - 1) * 100;
  const arith = perYear.length ? perYear.reduce((s, r) => s + r.ret, 0) / perYear.length : 0;
  const dd = ddOf(sim.eq, winStart, winEnd, startBase);
  const up = underPeak(cal, sim.eq, winStart, winEnd, startBase);
  let exSum = 0, exN = 0;
  for (let g = winStart; g <= winEnd; g++) if (sim.eq[g] > 0) { exSum += sim.inv[g] / sim.eq[g]; exN++; }
  const attr = (opts2 && opts2.attr) || 'close';
  const trades = sim.closed.filter(t => { const y = attr === 'entry' ? t.entryYear : t.closeYear; return y >= win[0] && y <= win[1]; });
  for (const t of trades) { const yy = attr === 'entry' ? t.entryYear : t.closeYear; const r = perYear.find(p => p.year === yy); if (r) r.trades = (r.trades || 0) + 1; }
  const wins = trades.filter(t => t.pct > 0).length;
  const sum = trades.reduce((s, t) => s + t.pct, 0);
  return {
    window: [perYear[0] ? perYear[0].year : win[0], perYear.length ? perYear[perYear.length - 1].year : win[1]],
    cum, perYear, geo, arith, dd,
    daysUnderPeak: up.days, recoveredAt: up.recoveredAt, openDaysUnderPeak: up.openDays,
    avgExposure: exN ? (exSum / exN) * 100 : 0,
    trades: trades.length, wins, winRate: trades.length ? (wins / trades.length) * 100 : 0,
    meanPct: trades.length ? sum / trades.length : 0,
    worstPct: trades.length ? Math.min(...trades.map(t => t.pct)) : 0,
    bestPct: trades.length ? Math.max(...trades.map(t => t.pct)) : 0,
    openAtEnd: trades.filter(t => t.open).length,
    blocked: sim.blocked.total, blockedSlots: sim.blocked.slots, blockedCash: sim.blocked.cash,
    lastEquity: lastEq, startBase,
  };
}

// opts.maxDD overrides the drawdown gate for a variant run (the index-tied variant sets it to the
// EGX100's own maximum drawdown on the same tune window). Every other gate is untouched.
export function gateRow(row, egxYearly, opts = {}) {
  const G = SPEC.GATES, tune = row.tune;
  const maxDD = opts.maxDD != null ? opts.maxDD : G.maxDD;
  const ddLabel = (opts.ddSource === 'index' || G.ddSource === 'index')
    ? `أقصى تراجع ≤ تراجع المؤشر ${maxDD}% (منحنى متصل 2017-2023)`
    : `أقصى تراجع ≤ ${maxDD}% (منحنى متصل 2017-2023)`;
  const beatTune = tune.perYear.filter(p => p.year >= SPEC.TUNE[0] && p.year <= SPEC.TUNE[1] && egxYearly.has(p.year) && p.ret > egxYearly.get(p.year)).length;
  const beatAll = row.full.perYear.filter(p => egxYearly.has(p.year) && p.ret > egxYearly.get(p.year)).length;
  const beatRank = row.rank.perYear.filter(p => egxYearly.has(p.year) && p.ret > egxYearly.get(p.year)).length;
  const activeYears = tune.perYear.filter(p => p.year >= SPEC.TUNE[0] && p.year <= SPEC.TUNE[1] && (p.trades || 0) > 0).length;
  const checks = [
    { name: 'dd', label: ddLabel, value: +tune.dd.toFixed(2), pass: tune.dd <= maxDD },
    { name: 'worst', label: 'أسوأ صفقة ≥ -40% (مقفولة 2017-2023)', value: +tune.worstPct.toFixed(2), pass: tune.worstPct >= G.worstTradePct },
    { name: 'mean', label: 'متوسط الصفقة ≥ 10% (مقفولة 2017-2023)', value: +tune.meanPct.toFixed(2), pass: tune.meanPct >= G.meanTradePct },
    { name: 'win', label: 'نسبة الكسب ≥ 40% (مقفولة 2017-2023)', value: +tune.winRate.toFixed(2), pass: tune.winRate >= G.winRate },
    { name: 'count', label: 'الصفقات ≤ 800 (مقفولة 2017-2023)', value: tune.trades, pass: tune.trades <= G.maxTrades },
    { name: 'floor', label: 'أرضية العينة: 30 صفقة ونشِط في 5 من 7 سنين', value: tune.trades + '/' + activeYears, pass: tune.trades >= G.minTrades && activeYears >= G.activeYears },
  ];
  return { pass: checks.every(c => c.pass), checks, failed: checks.filter(c => !c.pass).map(c => c.name), beatTune, beatAll, beatRank, activeYears, columnBeat5of7: beatTune >= G.beatYears };
}

export function benchmarkRow(ctx, win = SPEC.WINDOW) {
  const { cal } = ctx;
  const inWin = ctx.egx.filter(r => r[0] >= cal[0] && r[0] <= cal[cal.length - 1]);
  const base = inWin.length ? inWin[0][1] : 1;
  const eq = new Float64Array(cal.length), inv = new Float64Array(cal.length);
  let gi = 0, last = base;
  for (let g = 0; g < cal.length; g++) {
    while (gi < inWin.length && inWin[gi][0] <= cal[g]) { last = inWin[gi][1]; gi++; }
    eq[g] = SPEC.START * last / base; inv[g] = eq[g];
  }
  const m = metrics(ctx, { eq, inv, closed: [], blocked: { total: 0, slots: 0, cash: 0 }, cal, G: cal.length }, win);
  m.isBench = true;
  return m;
}

export function runStrategy(ctx, label, spec) {
  const trades = tradesFor(ctx, spec);
  const sim = simulate(ctx, trades);
  const row = { label, spec, sim, full: metrics(ctx, sim, SPEC.WINDOW), tune: metrics(ctx, sim, SPEC.TUNE), rank: metrics(ctx, sim, SPEC.RANK) };
  row.gates = gateRow(row, ctx.egxYearly);
  return row;
}
