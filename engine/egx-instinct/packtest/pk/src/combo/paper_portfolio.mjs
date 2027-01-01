// paper_portfolio.mjs — the live paper account for all published groups.
// The start session and start cash are read from docs/portfolio.json (its `start` is the first
// session on or after that date in the price calendar). No start date is hardcoded here.
// Same rules, universe and money model as the live signal sheet:
// signal read at the session close, fill at the NEXT session close with 0.5% slippage snapped to the
// EGX tick grid, 0.18% + 2 EGP per order, whole shares, 10 slots, 250,000 EGP liquidity floor on the
// last 60 sessions (window 60, owner 14 Dec 2026).
// Writes docs/portfolio.json, the single file the portfolio page reads.
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, getState } from './measure.mjs';
import { groupSpecs, loadLiveUniverse, WHY, CAPITAL, FEE_PCT, FEE_FLAT, LIQUIDITY_FLOOR_EGP, LIQUIDITY_WINDOW_SESSIONS } from './groups.mjs';

const WORK = process.env.EGX_WORK || '/mnt/archil/buffy/work';
const DOCS = process.env.EGX_DOCS || (WORK + '/egx-dashboard/docs');
const outPath = `${DOCS}/portfolio.json`;

let oldData = null;
if (fs.existsSync(outPath)) {
  try { oldData = JSON.parse(fs.readFileSync(outPath, 'utf8')); } catch { oldData = null; }
}
const oldG50 = oldData ? (oldData.groups || []).find(g => g.n === 'G50') || null : null;
const START = process.env.PAPER_START || (oldData && oldData.start);
if (!START) throw new Error('portfolio.json: start date is missing — the paper account cannot start without it');
const CAP = (oldData && oldData.startCash) || CAPITAL;

const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

const ctx = await loadLiveUniverse(loadUniverse);
const cal = ctx.cal;
const G = ctx.G;
const lastG = G - 1;
const lastDay = cal[lastG];
// START may be the cutoff date; the first real session on or after it is the account's first day.
let gStart = cal.findIndex(d => d >= START);
let startDay = gStart >= 0 ? cal[gStart] : START;

// EGX100 level: the backup series plus the latest published sessions in docs/egx100.json.
function loadIndex() {
  const map = new Map();
  for (const [d, v] of ctx.egx) map.set(String(d), +v);
  const ep = `${DOCS}/egx100.json`;
  if (fs.existsSync(ep)) {
    try { for (const [d, v] of JSON.parse(fs.readFileSync(ep, 'utf8'))) map.set(String(d), +v); } catch {}
  }
  return [...map.entries()].filter(([, v]) => Number.isFinite(v)).sort((a, b) => a[0] < b[0] ? -1 : 1);
}
const index = loadIndex();
function indexLevel(day) {
  let v = null;
  for (const r of index) { if (r[0] > day) break; v = r[1]; }
  return v;
}

const rules = {
  capital: CAP, feePct: FEE_PCT, feeFlat: FEE_FLAT, slippagePct: 0.5,
  tickAbove2: 0.01, tickBelow2: 0.001,
  execution: 'signal at the session close; buy/sell at the next session close with slippage, snapped to tick',
  slots: 10, liquidityFloorEgp: LIQUIDITY_FLOOR_EGP, liquidityWindowSessions: LIQUIDITY_WINDOW_SESSIONS,
  universe: `كل الأسهم اللي عندها بيانات سعر — الاستبعاد الوحيد سيولة أقل من 250 ألف (متوسط ${LIQUIDITY_WINDOW_SESSIONS} جلسة)`,
};

// Before the first session of the new account (no price session on/after START yet):
// write a flat, armed state with no old positions or trades.
if (gStart < 0) {
  const groups = groupSpecs().map(spec => ({
    n: spec.name, arm: spec.arm, keys: spec.trade.keys,
    cash: CAP, equity: CAP, ret: 0, pos: [], closed: [], accepted: [], ignored: [],
    eq: [], log: [], vsBench: null, lastDay,
  }));
  if (oldG50) groups.push(oldG50);
  const out = {
    schema: 2, start: START, startCash: CAP, last_update: lastDay,
    note: 'محفظة ورقية حية — لسه مبداتش: أول جلسة في الأسعار بعد تاريخ البداية هي أول يوم',
    rules, bench: [], benchRet: 0, groups,
  };
  fs.mkdirSync(DOCS, { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(out));
  console.log(`portfolio armed: start ${START} — no price session yet (last session ${lastDay})`);
  process.exit(0);
}

const benchStart = indexLevel(startDay);
const bench = [];
for (let g = gStart; g < G; g++) {
  const lvl = indexLevel(cal[g]);
  if (lvl != null) bench.push([cal[g], +lvl.toFixed(2)]);
}
const benchLast = bench.length ? bench[bench.length - 1][1] : null;
const benchRet = benchStart && benchLast ? (benchLast / benchStart - 1) * 100 : null;

const groups = [];
for (const spec of groupSpecs()) {
  const tr = tradesFor(ctx, spec.trade);
  // One paper account must never hold the same stock twice, and a full account must keep its
  // slots. The engine option does both checks at entry, before any cash is spent.
  const sim = simulate(ctx, tr, { ...spec.sim, fromDate: startDay, maxPerTicker: spec.sim.maxPerTicker != null ? spec.sim.maxPerTicker : 1 });
  const pos = [], closed = [], accepted = [], ignored = [];
  const enteredByDay = new Map(), exitedByDay = new Map();
  // A trade with open:true is still held only if it is in sim.openPositions. A stock whose
  // own last bar is before the calendar's last session can be closed early and still carry
  // open:true; that one must be listed in closed, not skipped.
  const stillOpen = new Set(sim.openPositions.map(p => p.si + '|' + p.entryG));
  const states = spec.trade.keys.map(k => getState(ctx, k));

  // Every entered trade, including those still open. sim.closed holds one record per entry.
  for (const t of sim.closed) {
    if (t.entryG < gStart || t.partial) continue;
    const st = ctx.stocks[t.si];
    const entryPx = +t.entryPx.toFixed(4);
    const sigBar = t.trade ? t.trade.e - 1 : -1;
    const fired = sigBar >= 0 ? spec.trade.keys.filter((k, ki) => states[ki][t.si][sigBar] === 1) : [];
    accepted.push([t.entryDate, st.t, entryPx, fired]);
    if (!enteredByDay.has(t.entryDate)) enteredByDay.set(t.entryDate, []);
    enteredByDay.get(t.entryDate).push(st.t);

    if (t.open && stillOpen.has(t.si + '|' + t.entryG)) continue;   // open positions are built from sim.openPositions below
    const costAll = t.outlay * (1 + FEE_PCT) + FEE_FLAT;
    const pnl = t.proceeds - costAll;
    let reason = 'signal';
    if (t.brake) reason = 'brake';
    else if (t.xTrail != null) reason = (t.xSig != null && t.xSig <= t.xTrail) ? 'signal' : 'stop';
    closed.push({
      ticker: st.t, entryDate: t.entryDate, exitDate: t.closeDate,
      entryPx, exitPx: +t.exitPx.toFixed(4), shares: t.shares,
      pct: +t.pct.toFixed(2), pnl: +pnl.toFixed(0), reason,
      sessions: Math.max(0, t.exitG - t.entryG),
    });
    if (!exitedByDay.has(t.closeDate)) exitedByDay.set(t.closeDate, []);
    exitedByDay.get(t.closeDate).push(st.t);
  }

  // The real open list at the last close. Its market value must add up to sim.inv[lastG].
  for (const p of sim.openPositions) {
    if (p.entryG < gStart) continue;
    const st = ctx.stocks[p.si];
    const cur = ctx.closeG[p.si][lastG];
    const costAll = p.outlay * (1 + FEE_PCT) + FEE_FLAT;
    const value = p.shares * cur;
    pos.push({
      ticker: st.t, entryDate: p.entryDate, entryPx: +p.entryPx.toFixed(4), shares: p.shares,
      cost: +costAll.toFixed(0), value: +value.toFixed(0),
      lastPx: +cur.toFixed(4),
      pnl: +(value - costAll).toFixed(0),
      pct: +((cur / p.entryPx - 1) * 100).toFixed(2),
      sessions: Math.max(0, lastG - p.entryG),
      days: Math.max(0, daysBetween(p.entryDate, lastDay)),
    });
  }

  for (const b of sim.blocked.list) {
    if (b.date < startDay) continue;
    ignored.push([b.date, b.ticker, b.why, WHY[b.why] || b.why]);
  }
  ignored.sort((a, b) => a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : (a[1] < b[1] ? -1 : 1));

  const eq = [], log = [];
  for (let g = gStart; g < G; g++) {
    const e = Math.round(sim.eq[g]);
    const c = Math.round(sim.eq[g] - sim.inv[g]);
    eq.push([cal[g], e]);
    log.push([cal[g], e, c, enteredByDay.get(cal[g]) || [], exitedByDay.get(cal[g]) || []]);
  }
  const equity = Math.round(sim.eq[lastG]);
  const cash = Math.round(sim.eq[lastG] - sim.inv[lastG]);
  const ret = +((sim.eq[lastG] / CAP - 1) * 100).toFixed(2);

  groups.push({
    n: spec.name, arm: spec.arm, keys: spec.trade.keys,
    cash, equity, ret, pos, closed, accepted, ignored, eq, log,
    vsBench: benchRet == null ? null : +(ret - benchRet).toFixed(2),
    lastDay,
  });
  console.log(spec.name.padEnd(12), 'pos', pos.length, 'closed', closed.length, 'ignored', ignored.length, 'eq', equity, 'ret', ret + '%');
}

// G50 is built by pally_v4.py and merge_50.py. Keep the published G50 object exactly as it is
// when this script runs alone, so adding groups never drops or rewrites path 50.
if (oldG50) groups.push(oldG50);

const out = {
  schema: 2,   // نسخة الملف: التشغيل بيعيد النشر لو النسخة المنشورة أقدم
  start: startDay, startCash: CAP, last_update: lastDay,
  note: 'محفظة ورقية حية — كل مجموعة بتشتري وتبيع بنفس قواعد المحرك',
  rules,
  bench, benchRet: benchRet == null ? null : +benchRet.toFixed(2),
  groups,
};
fs.mkdirSync(DOCS, { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out));
console.log('portfolio.json', fs.statSync(outPath).size, 'bytes | start', startDay, '| last session', lastDay);
