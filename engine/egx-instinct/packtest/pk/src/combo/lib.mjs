// lib.mjs — the combination engine, rebuilt 6 Dec 2026 from spec_v1 (items 1-6, 14-17) and DECISIONS 1-121.
// Rules implemented here, each traceable:
//   entry      : signal on the close of bar i (state flips 0 -> 1), executed at the close of bar i+1 (item 2).
//   slippage   : 0.5% each side, zero fees (items 3, 4).
//   7 mechanical exits (item 14, E = 7):
//                be15t15, atr2, atr3, trail15, trail20, trail25, breakLow20
//   stop = alert level, not an execution price: a stop touched on bar j exits at the close of bar j+1 (rule 1).
//   stops are checked with the low (a touch is enough); breakLow20 is checked with the close only (rules 2, 3).
//   stop and ATR levels come from the previous completed bar, then move up for the next bar (rule 3).
//   signal exits (item 14b): the combination's own keys, any / all / K-of-N; a key going flat counts, and the
//                exit is executed at the close of the next bar. For k keys there are exactly k rules (item 17).
//   money      : each year starts from 100,000 with fixed 10,000 per trade, independent trades, no slot cap
//                (item 16). A position open across 31 Dec is split at the 31 Dec close: the part after it goes
//                to the closing year and the position is not counted again as a new trade (item 6, option 1).
//   open end   : a position still open on the last bar is marked at the last close, no sale, no slippage (item 6-4).
//   repaired days: a trade whose entry or exit bar is a repaired/fake day is dropped and counted (item 94, 95, 108).
export const SLIP = 0.005;
export const START = 100000;
export const NOTIONAL = 10000;
export const EXITS = ['be15t15', 'atr2', 'atr3', 'trail15', 'trail20', 'trail25', 'breakLow20'];
export const EXIT_LABEL = {
  be15t15: 'BE 15/15', atr2: 'ATR x2', atr3: 'ATR x3', trail15: 'Trail 15%', trail20: 'Trail 20%',
  trail25: 'Trail 25%', breakLow20: 'Break 20-low',
};

export function prepStock(bars) {
  const n = bars.length;
  const date = new Array(n), o = new Float64Array(n), h = new Float64Array(n), l = new Float64Array(n), c = new Float64Array(n), yr = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const r = bars[i];
    date[i] = r[0]; o[i] = r[1]; h[i] = r[2]; l[i] = r[3]; c[i] = r[4];
    yr[i] = +r[0].slice(0, 4);
  }
  // ATR(14), Wilder, on true range: atr[i] uses bars 0..i (a completed bar)
  const atr = new Float64Array(n);
  { let s = 0; let prev = null;
    for (let i = 0; i < n; i++) {
      const tr = prev == null ? h[i] - l[i] : Math.max(h[i] - l[i], Math.abs(h[i] - prev), Math.abs(l[i] - prev));
      if (i < 14) { s += tr; atr[i] = i === 13 ? s / 14 : NaN; }
      else atr[i] = (atr[i - 1] * 13 + tr) / 14;
      prev = c[i];
    } }
  // lowest low of the 20 completed bars before bar i
  const low20 = new Float64Array(n).fill(NaN);
  { let dq = []; // simple O(n*20) is fine at 3.6k bars
    for (let i = 0; i < n; i++) {
      if (i >= 1) { let m = Infinity; for (let k = Math.max(0, i - 20); k < i; k++) if (l[k] < m) m = l[k]; low20[i] = m; }
    } }
  // DECISIONS 139/143/152: 200 warmup bars from the stock's own first bar, never before 2017-01-01.
  let i0 = 0;
  while (i0 < n && date[i0] < '2017-01-01') i0++;
  if (i0 < 200) i0 = 200;
  const cache = new Map();

  // exits for one entry bar e (bought at close[e] * (1+slip)); returns array of 7 {x, px, open}
  function exitsFor(e) {
    const hit = cache.get(e);
    if (hit) return hit;
    // سقف للكاش: المذكرة بتنمو مع كل إعداد جديد (نفس السهم، نقط دخول مختلفة)،
    // ومع 2000 إعداد كانت بتوصل 680 ميجا وتبطّئ العملية 5 مرات من الـGC.
    // مسح الكاش مش بيغيّر أي رقم — إعادة حساب نفس الشيء بس.
    if (cache.size > 4000) cache.clear();
    const ep = c[e] * (1 + SLIP);
    const res = new Array(7).fill(null);
    let peak = h[e];
    let left = 7;
    const put = (k, j) => {
      if (res[k]) return;
      const open = j + 1 >= n;
      res[k] = { x: open ? n - 1 : j + 1, px: open ? c[n - 1] : c[j + 1] * (1 - SLIP), open, trig: j };
      left--;
    };
    for (let j = e + 1; j < n && left > 0; j++) {
      const a = atr[j - 1];
      const sBE = peak >= ep * 1.15 ? Math.max(ep * 0.85, peak * 0.85) : ep * 0.85;
      const sT15 = peak * 0.85, sT20 = peak * 0.80, sT25 = peak * 0.75;
      const sA2 = Number.isFinite(a) ? peak - 2 * a : -Infinity;
      const sA3 = Number.isFinite(a) ? peak - 3 * a : -Infinity;
      const lo = l[j];
      if (lo <= sBE) put(0, j);
      if (lo <= sA2) put(1, j);
      if (lo <= sA3) put(2, j);
      if (lo <= sT15) put(3, j);
      if (lo <= sT20) put(4, j);
      if (lo <= sT25) put(5, j);
      if (Number.isFinite(low20[j]) && c[j] < low20[j]) put(6, j);
      if (h[j] > peak) peak = h[j];
    }
    for (let k = 0; k < 7; k++) if (!res[k]) res[k] = { x: n - 1, px: c[n - 1], open: true, trig: n - 1 };
    cache.set(e, res);
    return res;
  }
  return { t: null, n, i0, date, o, h, l, c, yr, atr, low20, exitsFor, flags: null, bars };
}

// flatCount[i] = number of the combination's keys flat on bar i
function flatCounts(states, n) {
  const out = new Int32Array(n);
  for (const s of states) for (let i = 0; i < n; i++) if (s[i] !== 1) out[i]++;
  return out;
}

// all entries of a combined state series: signal on bar i (flip 0->1), entry at bar i+1
function entriesOf(state, n) {
  const e = [];
  for (let i = 1; i < n - 2; i++) if (state[i] === 1 && state[i - 1] !== 1) e.push(i + 1);
  return e;
}

// split a trade at each 31 Dec inside its span (item 6, option 1)
function legsOf(st, e, x, ep, xp, open) {
  const legs = [];
  let y = st.yr[e], bs = e, bp = ep;
  for (let j = e + 1; j <= x; j++) {
    if (st.yr[j] !== y) {
      // boundary close = the last bar of year y before this bar
      const b = j - 1;
      legs.push({ year: y, e: bs, x: b, ep: bp, xp: st.c[b], pnl: NOTIONAL * (st.c[b] / bp - 1) });
      y = st.yr[j]; bs = b; bp = st.c[b];
    }
  }
  legs.push({ year: y, e: bs, x, ep: bp, xp, pnl: NOTIONAL * (xp / bp - 1), open: !!open });
  return legs;
}

function bad(st, i) { return st.flags && st.flags.has(st.date[i]); }

// one combination on one stock: entries from the combined state, one row per exit type + one per signal rule
export function runCombo(st, states, opts = {}) {
  const n = st.n;
  const k = states.length;
  const state = new Int8Array(n);
  for (let i = 0; i < n; i++) { let all = 1; for (const s of states) if (s[i] !== 1) { all = 0; break; } state[i] = all; }
  const entries = entriesOf(state, n).filter(e => e >= st.i0);
  const flat = flatCounts(states, n);
  const rows = [];
  if (!entries.length) return { rows };
  for (let xi = 0; xi < 7; xi++) {
    const trades = [];
    for (const e of entries) {
      const r = st.exitsFor(e)[xi];
      if (bad(st, e) || bad(st, r.x)) { trades.push({ dropped: true }); continue; }
      const legs = legsOf(st, e, r.x, st.c[e] * (1 + SLIP), r.px, r.open);
      trades.push({ e, x: r.x, open: r.open, legs, year: st.yr[e], pnl: legs.reduce((a, b) => a + b.pnl, 0) });
    }
    rows.push({ kind: 'exit', key: EXITS[xi], trades });
  }
  for (let K = 1; K <= k; K++) {
    const trades = [];
    for (const e of entries) {
      let x = -1;
      for (let j = e; j < n; j++) if (flat[j] >= K) { x = j; break; }
      if (x < 0) { x = n - 1; }
      const open = x + 1 >= n;
      const xx = open ? n - 1 : x + 1;
      const px = open ? st.c[n - 1] : st.c[xx] * (1 - SLIP);
      if (bad(st, e) || bad(st, xx)) { trades.push({ dropped: true }); continue; }
      const legs = legsOf(st, e, xx, st.c[e] * (1 + SLIP), px, open);
      trades.push({ e, x: xx, open, legs, year: st.yr[e], pnl: legs.reduce((a, b) => a + b.pnl, 0) });
    }
    rows.push({ kind: 'sig', key: 'K' + K, K, trades });
  }
  return { rows, entries: entries.length };
}

// per-year summary of one row (trades of one exit on one stock)
export function summarize(trades) {
  const byYear = new Map();
  const touch = y => { if (!byYear.has(y)) byYear.set(y, { year: y, entered: 0, legs: [], dropped: 0 }); return byYear.get(y); };
  for (const t of trades) {
    if (t.dropped) continue;
    touch(t.year).entered++;
    for (const L of t.legs) touch(L.year).legs.push(L);
  }
  const out = new Map();
  for (const [y, a] of byYear) {
    const legs = a.legs.slice().sort((p, q) => p.x - q.x);
    let eq = START, peak = START, dd = 0, wins = 0, gp = 0, gl = 0, worst = 0, sum = 0;
    for (const L of legs) {
      eq += L.pnl; if (eq > peak) peak = eq;
      const d = (peak - eq) / peak; if (d > dd) dd = d;
      if (L.pnl > 0) { wins++; gp += L.pnl; } else gl -= L.pnl;
      if (L.pnl < worst) worst = L.pnl;
      sum += L.pnl;
    }
    out.set(y, {
      year: y, trades: a.entered, legs: legs.length, wins, winRate: legs.length ? wins / legs.length : 0,
      meanPct: legs.length ? (sum / legs.length) / NOTIONAL * 100 : 0,
      worstPct: worst / NOTIONAL * 100, pf: gl > 0 ? gp / gl : (gp > 0 ? Infinity : 0),
      money: eq, ret: (eq / START - 1) * 100, dd: dd * 100, dropped: a.dropped,
    });
  }
  return out;
}

// full-period aggregate of one row across years (money compounded is NOT used: the ranking window is cumulative)
export function combine(years) {
  const ys = [...years.values()].sort((a, b) => a.year - b.year);
  const trades = ys.reduce((s, y) => s + y.trades, 0);
  const legs = ys.reduce((s, y) => s + y.legs, 0);
  const wins = ys.reduce((s, y) => s + y.wins, 0);
  const gp = ys.reduce((s, y) => s + Math.max(0, 0), 0);
  let money = START, peak = START, dd = 0, worst = 0;
  // cumulative return across the window: each year's P/L added to one running pot
  let pot = START;
  for (const y of ys) { pot += (y.money - START); if (pot > peak) peak = pot; const d = (peak - pot) / peak; if (d > dd) dd = d; if (y.worstPct < worst) worst = y.worstPct; }
  // meanPct: legs-weighted mean of the per-year mean trade, on the same notional basis summarize() uses.
  const meanPct = legs ? ys.reduce((s, y) => s + y.meanPct * y.legs, 0) / legs : 0;
  return { trades, legs, wins, winRate: legs ? wins / legs : 0, meanPct, ret: (pot / START - 1) * 100, dd: dd * 100, worstPct: worst, years: ys.length };
}
