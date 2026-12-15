// Paper-trading signal sheet: for each of the 11 groups, list what the official engine
// (signal exit OR 25% trailing stop, variant 12 / trailIdx 5) would hold on the newest session,
// and which names it entered on that session.
// Usage: node papersignals.mjs [YYYY-MM-DD]
import fs from 'fs';
import { loadUniverse, tradesFor, simulate } from './measure.mjs';

const WORK = process.env.EGX_WORK || '/mnt/archil/buffy/work';
const ELIG = WORK + '/egx-instinct/elig3.csv';
const WORK = process.env.EGX_WORK || '/mnt/archil/buffy/work';
const OUT = WORK + '/egx-instinct/live/paper';
fs.mkdirSync(OUT, { recursive: true });

const G = {
  G01: 'dcmid+emax_50_200+radarS+rtx',
  G02: 'blackflag+dcmid+radarT+rtx',
  G03: 'dcmid+obvfc+rtx+volob',
  G04: 'bayes_int+smctl+trendmagic',
  G05: 'btm+scalp',
  G06: 'ema73050200+rtx+smctl+trendmagic',
  G07: 'ats+pac+volob',
  G08: 'apex+smctl+trendmagic',
  G09: 'ats+frama+obvfc',
  G10: 'ats+bayes_int+blackflag+frama',
  G11: 'lnl+mso',
  G11b: 'lnl80+mso',   // G11 with LNL k1=0.8 (approved 11 Dec 2026 as a second paper variant)
  // keys-only twins of the four mixed groups (approved 11 Dec 2026): exit on the keys alone, no trailing stop
  G01k: 'dcmid+emax_50_200+radarS+rtx',
  G06k: 'ema73050200+rtx+smctl+trendmagic',
  G09k: 'ats+frama+obvfc',
  G10k: 'ats+bayes_int+blackflag+frama',
};
const KEYS_ONLY = new Set(['G01k', 'G06k', 'G09k', 'G10k']);

const sets = new Map();
for (const line of fs.readFileSync(ELIG, 'utf8').trim().split('\n').slice(1)) {
  const p = line.trim().split(',');
  if (p[5] !== 'TRUE') continue;
  if (!sets.has(p[0])) sets.set(p[0], new Set());
  sets.get(p[0]).add(p[1]);
}

const ctx = await loadUniverse();
for (const st of ctx.stocks) {
  const bad = new Uint8Array(st.n);
  for (let i = 0; i < st.n; i++) {
    const b = st.bars[i];
    if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1;
  }
  st.bad = bad;
}

const last = process.argv[2] || ctx.cal[ctx.G - 1];
const rows = [];
for (const [g, str] of Object.entries(G)) {
  const keys = str.split('+');
  const ex = KEYS_ONLY.has(g) ? { variant: 7 } : { variant: 12, trailIdx: 5 };
  const trades = tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, ...ex });
  const sim = simulate(ctx, trades, { eligSets: sets, liqCap: 0.05, wholeShares: true, feePct: 0.0018, feeFlat: 2 });
  const held = sim.closed.filter(p => p.open).map(p => ({
    ticker: p.ticker, entry: p.entryDate, px: +p.entryPx.toFixed(3), outlay: Math.round(p.outlay),
  }));
  const newEntries = sim.closed.filter(p => p.entryDate === last).map(p => ({
    ticker: p.ticker, px: +p.entryPx.toFixed(3), outlay: Math.round(p.outlay),
  }));
  const equity = Math.round(sim.eq[ctx.G - 1]);
  rows.push({ group: g, equity, open: held, entries: newEntries });
}

const out = { asOf: last, engine: 'signal OR 25% trail; k-suffixed groups exit on keys alone, 10 slots, 0.18% + 2 EGP, whole shares, 5% ADV; G11b = G11 with LNL k1=0.8', rows };
fs.writeFileSync(`${OUT}/${last}.json`, JSON.stringify(out, null, 1));

const md = [`# إشارات ${last}`, '', `قيمة المحفظة تراكميًا من 100,000 جنيه بداية 2017 · ${rows.length} مجموعة · محرك: إشارة أو وقف متحرك 25%`, ''];
for (const r of rows) {
  md.push(`## ${r.group} — حقوق الملكية ${r.equity.toLocaleString()} جنيه`);
  md.push(`جديد اليوم: ${r.entries.length ? r.entries.map(e => `${e.ticker} @ ${e.px} (${e.outlay})`).join(' · ') : 'لا شيء'}`);
  md.push(`مراكز مفتوحة (${r.open.length}): ${r.open.length ? r.open.map(o => `${o.ticker} @${o.px} من ${o.entry}`).join(' · ') : 'لا شيء'}`);
  md.push('');
}
fs.writeFileSync(`${OUT}/${last}.md`, md.join('\n'));
console.log(md.join('\n'));
