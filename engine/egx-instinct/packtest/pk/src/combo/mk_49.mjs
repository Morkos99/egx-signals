// mk_49.mjs — the 49th paper path. Reuses measure.mjs only (loadUniverse, tradesFor, simulate, metrics).
// Rules (owner, 13 Dec 2026):
//   - same keys and exits as the best of the 48 (G01k)
//   - candidates ranked by the 'prof' score, 12 slots, one twelfth of the portfolio per entry
//   - EGX100 brake: below the 200-session average for 5 sessions in a row -> no new entries, sells still run
//   - costs 0.18% + 2 EGP per order, 0.5% slippage, EGX tick grid
//   - max 20% of the portfolio value in one position at entry
import fs from 'fs';
import path from 'path';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';

const DIR = import.meta.dirname;
const E = path.resolve(DIR, '..', '..', '..', '..');
const OUT = path.join(E, 'report');
const NAME = 'G49';
const BASE = 'G01k';
const KEYS = ['dcmid', 'emax_50_200', 'radarS', 'rtx'];
const RULES = 'الدخول: كل المفاتيح = 1 | الخروج: أول مفتاح يخرج (k) | ترتيب المرشحين بالمكسب المتوقع و12 مركز | سقف وزن 20% للمركز | فرامل: EGX100 تحت متوسط 200 لمدة 5 جلسات';

const sets = new Map();
const elig = fs.readFileSync(path.join(E, 'elig3.csv'), 'utf8').trim().split('\n').slice(1);
for (const line of elig) { const p = line.trim().split(','); if (p[5] !== 'TRUE') continue; if (!sets.has(p[0])) sets.set(p[0], new Set()); sets.get(p[0]).add(p[1]); }

const ctx = await loadUniverse({ floorEgp: 0 });
for (const st of ctx.stocks) { const bad = new Uint8Array(st.n); for (let i = 0; i < st.n; i++) { const b = st.bars[i]; if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1; } st.bad = bad; }

const SIM = {
  eligSets: sets, liqCap: 0.05, wholeShares: true, feePct: 0.0018, feeFlat: 2, start: 100000,
  slots: 12, sizeDiv: 12, maxWeight: 0.20, rank: 'prof',
  brake: { ma: 200, need: 5, buf: 0.02 },
};

const calIdx = new Map(ctx.cal.map((d, i) => [d, i]));
const PER = [['2017-2018', 2017, 2018], ['2019-2023', 2019, 2023], ['2024-2026', 2024, 2026], ['2017-2026', 2017, 2026]];
const med = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : +(((s[m - 1] + s[m]) / 2).toFixed(1)); };

const tr = tradesFor(ctx, { keys: KEYS, exitKeys: KEYS, limitUp: 0.195, variant: 7, rule: 'any', trailPct: 0.25 });
const sim = simulate(ctx, tr, SIM);

const periods = {};
for (const [label, a, b] of PER) {
  const m = metrics(ctx, sim, [a, b]);
  const closed = sim.closed.filter(t => (t.closeYear >= a && t.closeYear <= b));
  const top3 = [...closed].sort((x, y) => y.pct - x.pct).slice(0, 3);
  const gone = new Set(top3.map(x => x.trade.si + ':' + x.trade.e));
  const sim2 = simulate(ctx, tr.filter(t => !gone.has(t.si + ':' + t.e)), SIM);
  const m2 = metrics(ctx, sim2, [a, b]);
  periods[label] = {
    cum: +m.cum.toFixed(1), dd: +m.dd.toFixed(1), trades: m.trades, winRate: +m.winRate.toFixed(1),
    meanPct: +m.meanPct.toFixed(2), bestPct: +m.bestPct.toFixed(2), worstPct: +m.worstPct.toFixed(2),
    geo: +m.geo.toFixed(1), exposure: +m.avgExposure.toFixed(0), lastEquity: Math.round(m.lastEquity),
    medianSessions: med(closed.map(t => calIdx.get(t.closeDate) - calIdx.get(t.entryDate))),
    cumWithoutTop3: +m2.cum.toFixed(1), top3Pct: top3.map(t => +t.pct.toFixed(1)),
  };
}

const trades = sim.closed.map(t => ({
  ticker: t.ticker, entry: t.entryDate, exit: t.closeDate, entryPx: +t.entryPx.toFixed(3),
  exitPx: +t.exitPx.toFixed(3), shares: t.shares, outlay: Math.round(t.outlay), proceeds: Math.round(t.proceeds),
  pnl: Math.round(t.proceeds - t.outlay), pct: +t.pct.toFixed(2),
  sessions: calIdx.get(t.closeDate) - calIdx.get(t.entryDate),
  days: Math.round((Date.parse(t.closeDate) - Date.parse(t.entryDate)) / 86400000), open: t.open ? 1 : 0,
}));

const full = metrics(ctx, sim, [2017, 2026]);
const years = full.perYear.map(p => {
  const m = metrics(ctx, sim, [p.year, p.year]);
  const closed = sim.closed.filter(t => t.closeYear === p.year);
  const wins = closed.filter(t => t.pct > 0).length;
  return {
    y: p.year, ret: +p.ret.toFixed(1), eq: Math.round(p.closing), open: Math.round(p.opening),
    n: closed.length, win: closed.length ? +(100 * wins / closed.length).toFixed(1) : 0, dd: +m.dd.toFixed(1),
    best: closed.length ? +Math.max(...closed.map(t => t.pct)).toFixed(1) : 0,
    worst: closed.length ? +Math.min(...closed.map(t => t.pct)).toFixed(1) : 0,
  };
});

// one top trade share of the whole portfolio profit (owner's concentration question)
const ranked = [...sim.closed].sort((x, y) => y.pct - x.pct);
const fee = x => x * 0.0018 + 2;
const tradeNet = t => (t.shares * t.exitPx - fee(t.shares * t.exitPx)) - (t.shares * t.entryPx + fee(t.shares * t.entryPx));
const grossGains = sim.closed.reduce((s, t) => s + Math.max(0, tradeNet(t)), 0);
const portProfit = full.lastEquity - 100000;
const topOne = ranked.length ? Math.max(0, tradeNet(ranked[0])) : 0;

const curves = {};
const pts = [];
for (let i = 0; i < sim.G; i += 5) pts.push([sim.cal[i], Math.round(sim.eq[i])]);
if (pts.length && pts[pts.length - 1][0] !== sim.cal[sim.G - 1]) pts.push([sim.cal[sim.G - 1], Math.round(sim.eq[sim.G - 1])]);
curves[NAME] = pts;

const WHY = { slot: 'مفيش مركز فاضي', cash: 'مفيش كاش', dup: 'عنده مركز في السهم', same: 'السهم عنده مركز مش رابح', same_notwinning: 'السهم عنده مركز مش رابح', market: 'السوق تحت المتوسط', univ: 'برة الكون', liq: 'سيولة قليلة', brake: 'فرامل EGX100' };
const sig = [];
for (const t of sim.closed) sig.push([t.entryDate, t.ticker, 1, '', t.entryPx, +t.pct.toFixed(2), t.closeDate]);
for (const b of sim.blocked.list) sig.push([b.date, b.ticker, 0, b.why, null, null, null]);
sig.sort((a, b) => a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : (a[1] < b[1] ? -1 : 1));
const eq = [];
let last = null;
for (let i = 0; i < sim.eq.length; i++) {
  const d = sim.cal[i]; if (!d) continue;
  if (last === null || i % 5 === 0 || i === sim.eq.length - 1) { eq.push([d, Math.round(sim.eq[i])]); last = i; }
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'trades_49.json'), JSON.stringify({ [NAME]: { base: BASE, arm: '49', keys: KEYS, rules: RULES, periods, trades } }));
fs.writeFileSync(path.join(OUT, 'curves_49.json'), JSON.stringify(curves));
fs.writeFileSync(path.join(OUT, 'yearly_49.json'), JSON.stringify([{ n: NAME, years }]));
fs.writeFileSync(path.join(OUT, 'live_49.json'), JSON.stringify({ [NAME]: { n: NAME, why: WHY, sig, eq } }));
fs.writeFileSync(path.join(OUT, 'top_49.json'), JSON.stringify({ [NAME]: {
  top1ShareOfPortfolioProfit: +(100 * topOne / (portProfit || 1)).toFixed(1),
  top1ShareOfGains: +(100 * topOne / (grossGains || 1)).toFixed(1),
  top1TradePct: ranked.length ? +ranked[0].pct.toFixed(2) : null,
  top1Ticker: ranked.length ? ranked[0].ticker : null,
  top1Entry: ranked.length ? ranked[0].entryDate : null,
  portfolioProfit: Math.round(portProfit),
} }));

console.log(NAME, 'cum', full.cum.toFixed(1), 'dd', full.dd.toFixed(1), 'trades', full.trades, 'win', full.winRate.toFixed(1));
console.log('largest trade =', +(100 * topOne / (portProfit || 1)).toFixed(1), '% of portfolio profit;', +(100 * topOne / (grossGains || 1)).toFixed(1), '% of gross gains');
