// mk_np3_plus.mjs — the 20 improved new-path groups and G49 entry-only brake.
// All numbers come from measure.mjs (loadUniverse, tradesFor, simulate, metrics), not copied data.
import fs from 'fs';
import path from 'path';
import { loadUniverse, tradesFor, simulate, metrics, getState } from './measure.mjs';
import { NP, K, armSim } from './groups.mjs';

const DIR = import.meta.dirname;
const OUT = path.resolve(DIR, '..', '..', '..', '..', 'np3_plus');
const PORTS = path.resolve(DIR, '..', 'ports');

const ctx = await loadUniverse({ floorEgp: 0 });
for (const st of ctx.stocks) {
  const bad = new Uint8Array(st.n);
  for (let i = 0; i < st.n; i++) {
    const b = st.bars[i];
    if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1;
  }
  st.bad = bad;
}
ctx.states = ctx.states || new Map();
if (!ctx.states.has('lnl80')) {
  const m = await import(path.join(PORTS, 'p_lnl.mjs'));
  ctx.states.set('lnl80', ctx.stocks.map(st => m.state(st.bars, { k1: 0.8, k2: 1.0 })));
}

const portCache = new Map();
async function port(key) {
  const file = key === 'lnl80' ? 'lnl' : key;
  if (!portCache.has(file)) portCache.set(file, await import(path.join(PORTS, 'p_' + file + '.mjs')));
  return portCache.get(file);
}
async function variantState(key, q) {
  const id = key + ':' + JSON.stringify(q);
  if (ctx.states.has(id)) return id;
  const m = await port(key);
  ctx.states.set(id, ctx.stocks.map(st => m.state(st.bars, q)));
  return id;
}

const calIdx = new Map(ctx.cal.map((d, i) => [d, i]));
const PER = [['2017-2018', 2017, 2018], ['2019-2023', 2019, 2023], ['2024-2026', 2024, 2026], ['2017-2026', 2017, 2026]];
const med = a => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : +(((s[m - 1] + s[m]) / 2).toFixed(1));
};

// Each entry: one extra group next to its base path. replace maps a default key to a variant key.
const PLUS = [
  { name: 'F02 محسن', base: 'F02', replace: { scalp: { fast: 89, med: 200, pac: 34, lookback: 5 } } },
  { name: 'F22 محسن', base: 'F22', replace: { apex: { volLen: 10 } } },
  { name: 'F05 محسن', base: 'F05', replace: { blackflag: { atrFactor: 7 } } },
  { name: 'F03 محسن', base: 'F03', replace: { scalp: { fast: 55 } } },
  { name: 'F25 محسن', base: 'F25', replace: { blackflag: { atrPeriod: 40 } } },
  { name: 'F20 محسن', base: 'F20', replace: { frama: { distance: 2.0 } } },
  { name: 'F10 محسن', base: 'F10', replace: { blackflag: { atrPeriod: 40 } } },
  { name: 'F07 محسن', base: 'F07', replace: { rtx: { threshold: 25 } } },
  { name: 'F12 محسن', base: 'F12', replace: { apex: { volLen: 10 } } },
  { name: 'F13 محسن', base: 'F13', replace: { scalp: { med: 250 } } },
  { name: 'F16 محسن', base: 'F16', replace: { blackflag: { atrPeriod: 40 } } },
  { name: 'F17 محسن', base: 'F17', replace: { volob: { len2: 30 } } },
  { name: 'F19 محسن', base: 'F19', replace: { apex: { volLen: 10 } } },
  { name: 'F21 محسن', base: 'F21', replace: { lnl80: { k1: 0.8, k2: 0.8 } } },
  { name: 'F24 محسن', base: 'F24', replace: { lnl80: { k1: 1.2, k2: 1.0 }, andean: { len: 100 }, blackflag: { atrPeriod: 40 } } },
  { name: 'F26 محسن', base: 'F26', replace: { apex: { len: 34 } } },
  // Entry filters: filter joins the entry keys, exit stays the path's own exit.
  { name: 'F01 فلتر', base: 'F01', filter: { key: 'volob', entry: ['volob'] } },
  { name: 'F03 فلتر', base: 'F03', filter: { key: 'trendmagic', entry: ['trendmagic'] } },
  { name: 'F05 فلتر', base: 'F05', filter: { key: 'radarT', entry: ['radarT'] } },
  // F21 with breakLow20 replacing its own exit.
  { name: 'F21 خروج', base: 'F21', classic: 'low20' },
];

const SIM = { wholeShares: true, feePct: 0.0018, feeFlat: 2, start: 100000, slots: 10 };

function rowFor(name, keys, exitKeys, variant, rule, simExtra, classic) {
  const trade = {
    keys, exitKeys, limitUp: 0.195, variant, rule, trailPct: 0.25,
    ...(classic ? { classic } : {}),
  };
  const simOpts = { ...SIM, ...simExtra };
  const tr = tradesFor(ctx, trade);
  const sim = simulate(ctx, tr, simOpts);
  const periods = {};
  for (const [label, a, b] of PER) {
    const m = metrics(ctx, sim, [a, b]);
    const closed = sim.closed.filter(t => t.closeYear >= a && t.closeYear <= b);
    const top3 = [...closed].sort((x, y) => y.pct - x.pct).slice(0, 3);
    const gone = new Set(top3.map(x => x.trade.si + ':' + x.trade.e));
    const sim2 = simulate(ctx, tr.filter(t => !gone.has(t.si + ':' + t.e)), simOpts);
    const m2 = metrics(ctx, sim2, [a, b]);
    periods[label] = {
      cum: +m.cum.toFixed(1), dd: +Math.abs(m.dd).toFixed(1), trades: m.trades, winRate: +m.winRate.toFixed(1),
      meanPct: +m.meanPct.toFixed(2), bestPct: +m.bestPct.toFixed(2), worstPct: +m.worstPct.toFixed(2),
      geo: +m.geo.toFixed(1), exposure: +m.avgExposure.toFixed(0), lastEquity: Math.round(m.lastEquity),
      medianSessions: med(closed.map(t => calIdx.get(t.closeDate) - calIdx.get(t.entryDate))),
      cumWithoutTop3: +m2.cum.toFixed(1), top3Pct: top3.map(t => +t.pct.toFixed(1)),
    };
  }
  const full = metrics(ctx, sim, [2017, 2026]);
  const trades = sim.closed.map(t => ({
    ticker: t.ticker, entry: t.entryDate, exit: t.closeDate, entryPx: +t.entryPx.toFixed(3),
    exitPx: +t.exitPx.toFixed(3), shares: t.shares, outlay: Math.round(t.outlay), proceeds: Math.round(t.proceeds),
    pnl: Math.round(t.proceeds - t.outlay), pct: +t.pct.toFixed(2),
    sessions: calIdx.get(t.closeDate) - calIdx.get(t.entryDate),
    days: Math.round((Date.parse(t.closeDate) - Date.parse(t.entryDate)) / 86400000), open: t.open ? 1 : 0,
  }));
  const pts = [];
  for (let i = 0; i < sim.G; i += 5) pts.push([sim.cal[i], Math.round(sim.eq[i])]);
  if (pts.length && pts[pts.length - 1][0] !== sim.cal[sim.G - 1]) pts.push([sim.cal[sim.G - 1], Math.round(sim.eq[sim.G - 1])]);
  const summary = { tr: full.trades, wr: +full.winRate.toFixed(1), best: +full.bestPct.toFixed(2), worst: +full.worstPct.toFixed(2), dd: +Math.abs(full.dd).toFixed(1), cum: +full.cum.toFixed(1), pk: '2017-2026',
    notop3: periods['2017-2026'].cumWithoutTop3, exp: periods['2017-2026'].exposure };
  const compact = trades.map(t => [t.ticker, t.entry, t.exit, t.entryPx, t.exitPx, t.shares, t.outlay, t.proceeds, t.pnl, t.pct, t.sessions, t.open]);
  return {
    data: { n: name, k: keys, r: rule, p: periods, t: compact },
    curve: pts, summary,
    tr: { n: name, r: rule, k: keys, t: compact },
  };
}

const data = [], curves = {}, summary = {}, trs = {};
for (const item of PLUS) {
  const def = NP[item.base];
  const isContext = def.mode === 'context';
  const keys = [...def.keys];
  let exitKeys = isContext ? [...def.keys] : [def.exit];
  let variant = 7;
  let classic = null;
  let simExtra = {};
  let note = '';

  if (item.replace) {
    for (const [k, q] of Object.entries(item.replace)) {
      const idx = keys.indexOf(k);
      if (idx < 0) {
        if (!isContext && def.exit === k) {
          exitKeys = [await variantState(k, q)];
          note += ' | ' + k + '(exit)=' + Object.entries(q).map(([a, b]) => a + ':' + b).join(',');
          continue;
        }
        throw new Error(item.name + ': key ' + k + ' not in path');
      }
      keys[idx] = await variantState(k, q);
      if (isContext) exitKeys[idx] = keys[idx];
      else if (exitKeys[0] === k) exitKeys = [keys[idx]];
      note += ' | ' + k + '=' + Object.entries(q).map(([a, b]) => a + ':' + b).join(',');
    }
  }
  if (item.filter) {
    keys.push(...item.filter.entry);
    note += ' | فلتر دخول: ' + item.filter.key;
  }
  if (item.classic) {
    variant = 17; classic = item.classic; exitKeys = null;
    note += ' | خروج: breakLow20';
  }
  const baseRule = isContext
    ? 'الدخول: كل المفاتيح = 1 | الخروج: اختفاء الإشارة المركّبة'
    : 'الدخول: كل مفاتيح الدخول = 1 | الخروج: مفتاح الخروج = 0';
  const r = rowFor(item.name, keys, exitKeys, variant, 'any', simExtra, classic);
  r.data.r = baseRule + note;
  r.tr.r = r.data.r;
  data.push(r.data); curves[item.name] = r.curve; summary[item.name] = r.summary; trs[item.name] = r.tr;
  console.log(item.name, 'cum', r.summary.cum, 'trades', r.summary.tr);
}

// G49 with an entry-only brake: same keys and ranking, open positions keep running.
{
  const name = 'G49 حماية 2';
  const keys = K.G01k;
  const rule = 'الدخول: كل المفاتيح = 1 | الخروج: أول مفتاح يخرج (k) | ترتيب المرشحين و12 مركز | سقف وزن 20% | فرامل: EGX100 تحت متوسط 200 لمدة 5 جلسات — تمنع الدخول الجديد فقط';
  const simExtra = { ...armSim('h'), slots: 12, rank: 'prof', maxWeight: 0.20, sizeDiv: 12, brake: { ma: 200, need: 5, buf: 0.02, entryOnly: true } };
  const r = rowFor(name, keys, keys, 7, 'any', simExtra, null);
  r.data.r = rule; r.tr.r = rule;
  data.push(r.data); curves[name] = r.curve; summary[name] = r.summary; trs[name] = r.tr;
  console.log(name, 'cum', r.summary.cum, 'trades', r.summary.tr);
}

fs.mkdirSync(path.join(OUT, 'tr'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'data.json'), JSON.stringify({ g: data }));
fs.writeFileSync(path.join(OUT, 'curves.json'), JSON.stringify(curves));
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary));
for (const [n, v] of Object.entries(trs)) fs.writeFileSync(path.join(OUT, 'tr', n + '.json'), JSON.stringify(v));
console.log('np3_plus:', data.length, 'groups written to', OUT);
