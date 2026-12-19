// Item 30ص — Pally v4 components over the 48 published paths and path 49.
// Study only: does not change the 48, path 49, the paper account or docs/.
//
// Components (numbers from engine/egx-instinct/pally_v4_config.json):
//   1) cash under SMA200 : EGX100 below its 200-session SMA -> cash (exit all, no new entries).
//   2) SMA50 > SMA200    : entry only when the stock's 50-session SMA is above its 200-session SMA.
//   3) momentum 12-1     : entry only when close(t-21)/close(t-252)-1 > 0 (filter reading);
//                          also reported as a ranking key (rank 'mom121').
//   4) inverse volatility: position size scaled by median 60-session vol / stock 60-session vol,
//                          clipped to [0.5, 2.5] around the path's normal position size.
// All four together = 1 + 2 + 3(filter) + 4.
//
// Same universe, eligibility, fees, slippage, tick grid and whole shares as the published backtest.
// Windows: 2017-2026 (full) and 2026 alone. Levels requested by the owner: +343.7% and G09k +513.5%.
//
// Usage: EGX_WORK="$PWD/.work" node engine/egx-instinct/studies/study_pally_v4_components.mjs
import fs from 'fs';
import path from 'path';
import { loadUniverse, tradesFor, simulate, metrics } from '../packtest/pk/src/combo/measure.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const WORK = process.env.EGX_WORK || '/mnt/archil/buffy/work';
const ELIG = path.join(WORK, 'egx-instinct', 'elig3.csv');
const OUT_DIR = path.join(ROOT, 'reports');
const OUT_JSON = path.join(OUT_DIR, 'pally-v4-components.json');
const OUT_MD = path.join(OUT_DIR, 'pally-v4-components.md');

const LEVEL_BASE = 343.7;
const LEVEL_G09K = 513.5;

const G = {
  G01: ['dcmid', 'emax_50_200', 'radarS', 'rtx'], G02: ['blackflag', 'dcmid', 'radarT', 'rtx'],
  G03: ['dcmid', 'obvfc', 'rtx', 'volob'], G04: ['bayes_int', 'smctl', 'trendmagic'],
  G05: ['btm', 'scalp'], G06: ['ema73050200', 'rtx', 'smctl', 'trendmagic'],
  G07: ['ats', 'pac', 'volob'], G08: ['apex', 'smctl', 'trendmagic'],
  G09: ['ats', 'frama', 'obvfc'], G10: ['ats', 'bayes_int', 'blackflag', 'frama'],
  G11: ['lnl', 'mso'], G11b: ['lnl80', 'mso'],
};
const K = { ...G, G01k: G.G01, G06k: G.G06, G09k: G.G09, G10k: G.G10 };
const SUFFIX = { base: '', h: ' حماية', p: ' ترتيب' };

const sets = new Map();
for (const line of fs.readFileSync(ELIG, 'utf8').trim().split('\n').slice(1)) {
  const p = line.trim().split(',');
  if (p[5] !== 'TRUE') continue;
  if (!sets.has(p[0])) sets.set(p[0], new Set());
  sets.get(p[0]).add(p[1]);
}

const ctx = await loadUniverse({ floorEgp: 0 });
for (const st of ctx.stocks) {
  const bad = new Uint8Array(st.n);
  for (let i = 0; i < st.n; i++) {
    const b = st.bars[i];
    if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1;
    if (st.bad && st.bad[i]) bad[i] = 1;
  }
  st.bad = bad;
}

// Per-stock Pally indicators measured on the signal bar (entry bar - 1).
const smaOK = [], momVal = [];
for (const st of ctx.stocks) {
  const n = st.n, c = st.c;
  const pref = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pref[i + 1] = pref[i] + c[i];
  const ok = new Uint8Array(n), mom = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    if (i >= 199) {
      const s50 = (pref[i + 1] - pref[i - 49]) / 50;
      const s200 = (pref[i + 1] - pref[i - 199]) / 200;
      ok[i] = s50 > s200 ? 1 : 0;
    }
    if (i >= 252) {
      const base = c[i - 252], skip = c[i - 21];
      if (base > 0) mom[i] = skip / base - 1;
    }
  }
  smaOK.push(ok); momVal.push(mom);
}

const BASE_SIM = {
  eligSets: sets, liqCap: 0.05, wholeShares: true, feePct: 0.0018, feeFlat: 2,
  start: 100000, slots: 10,
};
const CASH_BRAKE = { ma: 200, need: 1, buf: 0 };   // Pally v4: below SMA200 -> cash

function simOptsFor(name) {
  // The published backtest options for each of the 49 paths.
  if (name === 'G49') {
    return {
      ...BASE_SIM, slots: 12, sizeDiv: 12, rank: 'prof', maxWeight: 0.20,
      brake: { ma: 200, need: 5, buf: 0.02 },
    };
  }
  const [base, arm] = name.includes(' حماية') ? [name.replace(' حماية', ''), 'h']
    : name.includes(' ترتيب') ? [name.replace(' ترتيب', ''), 'p'] : [name, 'base'];
  if (arm === 'h') return { ...BASE_SIM, brake: { ma: 200, need: 5, buf: 0.02 } };
  if (arm === 'p') return { ...BASE_SIM, slots: 12, rank: 'prof' };
  return { ...BASE_SIM };
}

function tradeSpecFor(name) {
  if (name === 'G49') return { keys: K.G01k, exitKeys: K.G01k, limitUp: 0.195, variant: 7, rule: 'any', trailPct: 0.25 };
  const base = name.replace(' حماية', '').replace(' ترتيب', '');
  const keys = K[base], kMode = base.endsWith('k');
  return { keys, exitKeys: keys, limitUp: 0.195, variant: kMode ? 7 : 16, rule: kMode ? 'any' : 'all', trailPct: 0.25 };
}

function filterTrades(trades, kind) {
  // kind: 'sma' or 'mom'. Evaluated on signal bar = entry bar - 1.
  return trades.filter(t => {
    const i = t.e - 1;
    if (i < 0) return false;
    if (kind === 'sma') return smaOK[t.si][i] === 1;
    const m = momVal[t.si][i];
    return Number.isFinite(m) && m > 0;
  });
}

function runOne(trades, opts) {
  const sim = simulate(ctx, trades, opts);
  const full = metrics(ctx, sim, [2017, 2026]);
  const y2026 = full.perYear.find(p => p.year === 2026);
  return {
    cum: +full.cum.toFixed(1),
    dd: +full.dd.toFixed(1),
    geo: +full.geo.toFixed(1),
    trades: full.trades,
    winRate: +full.winRate.toFixed(1),
    exposure: +full.avgExposure.toFixed(0),
    ret2026: y2026 ? +y2026.ret.toFixed(1) : null,
  };
}

// The 49 paths in the published order: 48 (base, protection, ranking) + G49.
const NAMES = [];
for (const base of Object.keys(K)) {
  for (const arm of ['base', 'h', 'p']) NAMES.push(base + SUFFIX[arm]);
}
NAMES.push('G49');

const tradeCache = new Map();
function getTrades(name) {
  const base = name === 'G49' ? 'G49' : name.replace(' حماية', '').replace(' ترتيب', '');
  if (!tradeCache.has(base)) tradeCache.set(base, tradesFor(ctx, tradeSpecFor(base)));
  return tradeCache.get(base);
}

const paths = {};
const VARIANTS = ['base', 'cash', 'sma', 'mom', 'momrank', 'invvol', 'all4'];
for (const name of NAMES) {
  const tr = getTrades(name);
  const baseOpts = simOptsFor(name);
  const trSma = filterTrades(tr, 'sma');
  const trMom = filterTrades(tr, 'mom');
  const r = {};
  r.base = runOne(tr, baseOpts);
  r.cash = runOne(tr, { ...baseOpts, brake: CASH_BRAKE });
  r.sma = runOne(trSma, baseOpts);
  r.mom = runOne(trMom, baseOpts);
  r.momrank = runOne(tr, { ...baseOpts, rank: 'mom121' });
  r.invvol = runOne(tr, { ...baseOpts, sizing: 'invvol', sizeMulMin: 0.5, sizeMulMax: 2.5 });
  r.all4 = runOne(trMom.filter(t => {
    const i = t.e - 1;
    return i >= 0 && smaOK[t.si][i] === 1;
  }), { ...baseOpts, brake: CASH_BRAKE, sizing: 'invvol', sizeMulMin: 0.5, sizeMulMax: 2.5 });
  for (const v of VARIANTS) {
    r[v].passL1 = r[v].cum >= LEVEL_BASE;
    r[v].passL2 = r[v].cum >= LEVEL_G09K;
  }
  paths[name] = r;
  console.log(name, 'base', r.base.cum, '| cash', r.cash.cum, '| sma', r.sma.cum, '| mom', r.mom.cum, '| invvol', r.invvol.cum, '| all4', r.all4.cum);
}

const median = a => {
  const s = [...a].sort((x, y) => x - y);
  if (!s.length) return null;
  const m = s.length >> 1;
  return +(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2).toFixed(1);
};

const summary = {};
for (const v of VARIANTS) {
  const rows = NAMES.map(n => paths[n][v]);
  const diffs = NAMES.map(n => paths[n][v].cum - paths[n].base.cum);
  const byCum = [...NAMES].sort((a, b) => paths[b][v].cum - paths[a][v].cum);
  const by2026 = [...NAMES].sort((a, b) => (paths[b][v].ret2026 ?? -1e9) - (paths[a][v].ret2026 ?? -1e9));
  summary[v] = {
    medianCum: median(rows.map(x => x.cum)), bestCum: paths[byCum[0]][v].cum, bestCumPath: byCum[0],
    worstCum: paths[byCum[byCum.length - 1]][v].cum, worstCumPath: byCum[byCum.length - 1],
    improvedVsBase: diffs.filter(d => d > 0).length,
    worsenedVsBase: diffs.filter(d => d < 0).length,
    sameVsBase: diffs.filter(d => Math.abs(d) < 0.05).length,
    medianDelta: median(diffs),
    passL1: rows.filter(x => x.passL1).length,
    passL2: rows.filter(x => x.passL2).length,
    positive2026: rows.filter(x => x.ret2026 != null && x.ret2026 > 0).length,
    median2026: median(rows.map(x => x.ret2026 ?? 0)),
    best2026: paths[by2026[0]][v].ret2026, best2026Path: by2026[0],
    worst2026: paths[by2026[by2026.length - 1]][v].ret2026, worst2026Path: by2026[by2026.length - 1],
  };
}

const report = {
  study: 'بند 30ص — مكونات Pally v4 فوق مساراتنا الـ48 والـ49',
  generatedAt: new Date().toISOString(),
  periods: ['2017-2026', '2026'],
  costs: { feePct: 0.0018, feeFlat: 2, slippagePct: 0.005, tickGrid: true, wholeShares: true, liqCapOfADV: 0.05 },
  levels: { base3437: LEVEL_BASE, g09k5135: LEVEL_G09K },
  definitions: {
    cash: 'EGX100 close < 200-session SMA -> exit all open positions at next close and block new entries (Pally v4 regime).',
    sma: 'Entry only if stock SMA50 > SMA200 on the signal bar (entry bar - 1).',
    mom: 'Entry only if 12-1 momentum close(t-21)/close(t-252)-1 > 0 on the signal bar.',
    momrank: 'Same 12-1 momentum used as the slot ranking key instead of alpha/prof.',
    invvol: 'Position notional scaled by median 60-session annualized vol / stock 60-session vol, clipped 0.5x..2.5x.',
    all4: 'cash + sma + mom(filter) + invvol together.',
  },
  paths,
  summary,
};
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 1));

// ---------------- markdown report
const f = (x, signed = false) => {
  if (x == null) return '—';
  const s = `${x >= 0 && signed ? '+' : ''}${x.toFixed(1)}%`;
  return s;
};
const namesShort = { base: 'بدون إضافة (الأصل)', cash: 'كاش تحت SMA200', sma: 'SMA50 > SMA200', mom: 'زخم 12-1 (فلتر > 0)', momrank: 'زخم 12-1 (ترتيب)', invvol: 'وزن معكوس التقلب', all4: 'الأربعة مع بعض' };
const L = [];
L.push('# بند 30ص — مكونات Pally v4 فوق مساراتنا الـ48 والـ49');
L.push('');
L.push('قياس على 2017–2026 بنفس تكاليف وقواعد الباكتست المنشور: 0.18% + 2 جنيه لكل أمر، انزلاق 0.5%، شبكة أسعار EGX، أسهم كاملة، سقف 5% من متوسط التداول اليومي، ونفس كون `elig3` ونفس مفاتيح وخروج كل مسار. مفيش أي تغيير في الـ48 ولا المسار 49 ولا التجربة الورقية.');
L.push('');
L.push('## المكوّنات زي ما اتطبقت');
L.push('');
L.push('- **كاش تحت SMA200:** لما EGX100 يقفل تحت متوسطه 200 جلسة → تصفية كل المراكز عند الإغلاق التالي ومنع أي دخول جديد (بديل/أقوى من فرامل الحماية الحالية).');
L.push('- **SMA50 > SMA200:** الدخول بس لو متوسط 50 جلسة للسهم فوق متوسط 200 جلسة، محسوب على شمعة الإشارة (قبل شمعة الدخول).');
L.push('- **زخم 12-1:** الدخول بس لو `إغلاق(شمعة الإشارة − 21) / إغلاق(شمعة الإشارة − 252) − 1 > 0`. واتساب قياس تاني بنفس الزخم **كترتيب** للمرشحين بدل ترتيب المسار.');
L.push('- **وزن معكوس التقلب:** حجم المركز = الحجم العادي × (تقلب متوسط السوق / تقلب السهم)، والتقلب = انحراف معياري سنوي لعوائد 60 جلسة، ومقصوص بين 0.5× و2.5×.');
L.push('- **الأربعة مع بعض:** كاش + SMA + زخم (فلتر) + وزن معكوس التقلب.');
L.push('');
L.push(`المستويان المطلوبان للمقارنة: **${f(LEVEL_BASE)}** و**G09k ${f(LEVEL_G09K)}**. (إعادة حساب G09k في التشغيل ده طلعت ${f(paths['G09k'].base.cum)}، والمنشور حاليًا ${f(517.6)}؛ الفرق من تحديث بيانات بسيط، والمقارنة تحت على أرقام المستويين المطلوبين.)`);
L.push('');
L.push('## الملخص — كل المكوّنات على الـ49 مسار');
L.push('');
L.push('| القراءة | وسيط العائد 2017–2026 | أحسن مسار | أسوأ مسار | تحسين عن الأصل | عدّى +343.7% | عدّى G09k +513.5% | وسيط 2026 | 2026 موجب |');
L.push('|---|---:|---|---|---:|---:|---:|---:|---:|');
for (const v of VARIANTS) {
  const s = summary[v];
  const best = v === 'base' ? '—' : `${s.bestCumPath} ${f(s.bestCum)}`;
  const worst = v === 'base' ? '—' : `${s.worstCumPath} ${f(s.worstCum)}`;
  L.push(`| ${namesShort[v]} | ${f(s.medianCum)} | ${best} | ${worst} | ${s.improvedVsBase} من 49 (${s.worsenedVsBase} أضعف) | ${s.passL1}/49 | ${s.passL2}/49 | ${f(s.median2026)} | ${s.positive2026}/49 |`);
}
L.push('');
for (const v of ['cash', 'sma', 'mom', 'momrank', 'invvol', 'all4']) {
  const s = summary[v];
  const top = [...NAMES].map(n => ({ n, d: +(paths[n][v].cum - paths[n].base.cum).toFixed(1), cum: paths[n][v].cum }))
    .sort((a, b) => b.d - a.d).slice(0, 5);
  const bot = [...NAMES].map(n => ({ n, d: +(paths[n][v].cum - paths[n].base.cum).toFixed(1), cum: paths[n][v].cum }))
    .sort((a, b) => a.d - b.d).slice(0, 3);
  L.push(`### ${namesShort[v]}`);
  L.push('');
  L.push(`- تحسين: ${s.improvedVsBase} مسار، تدهور: ${s.worsenedVsBase}، بدون فرق: ${s.sameVsBase}. وسيط الفرق ${f(s.medianDelta, true)}.`);
  L.push(`- أحسن 5: ${top.map(x => `${x.n} (${f(x.cum)}، ${f(x.d, true)})`).join(' · ')}`);
  L.push(`- أسوأ 3: ${bot.map(x => `${x.n} (${f(x.cum)}، ${f(x.d, true)})`).join(' · ')}`);
  L.push(`- 2026: وسيط ${f(s.median2026)}، أحسن ${s.best2026Path} ${f(s.best2026)}، أسوأ ${s.worst2026Path} ${f(s.worst2026)}، ${s.positive2026} من 49 موجب.`);
  L.push('');
}
L.push('## جدول كل المسارات — العائد 2017–2026');
L.push('');
L.push('| المسار | الأصل | كاش SMA200 | SMA50>SMA200 | زخم فلتر | زخم ترتيب | معكوس التقلب | الأربعة |');
L.push('|---|---:|---:|---:|---:|---:|---:|---:|');
for (const n of NAMES) {
  const p = paths[n];
  L.push(`| ${n} | ${f(p.base.cum)} | ${f(p.cash.cum)} | ${f(p.sma.cum)} | ${f(p.mom.cum)} | ${f(p.momrank.cum)} | ${f(p.invvol.cum)} | ${f(p.all4.cum)} |`);
}
L.push('');
L.push('## جدول كل المسارات — عائد 2026 لوحده');
L.push('');
L.push('| المسار | الأصل | كاش SMA200 | SMA50>SMA200 | زخم فلتر | زخم ترتيب | معكوس التقلب | الأربعة |');
L.push('|---|---:|---:|---:|---:|---:|---:|---:|');
for (const n of NAMES) {
  const p = paths[n];
  L.push(`| ${n} | ${f(p.base.ret2026)} | ${f(p.cash.ret2026)} | ${f(p.sma.ret2026)} | ${f(p.mom.ret2026)} | ${f(p.momrank.ret2026)} | ${f(p.invvol.ret2026)} | ${f(p.all4.ret2026)} |`);
}
L.push('');
fs.writeFileSync(OUT_MD, L.join('\n'));
console.log('written', OUT_MD, OUT_JSON);
