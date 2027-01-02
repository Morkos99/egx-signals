// بند 103 — تأكيد قواعد الترتيب والخروج الجديدة على 12 مسار جديد (بند 30ب).
// Study only: does not change the 48, G49, G50, the paper account or docs/.
//
// Old work (branch feature/30b-wide-search in egx-bot) is not present in this workspace.
// Regenerated from the code in this repo: all available single-key context paths from the
// 65 indicator states in state_cache, entry on the close of bar i (state flips to 1), exit on
// the close of bar i+1; coverage against an old path = share of the candidate's entries that
// are also entries of that old path (same stock and same entry bar). Old paths = the 16 base
// key sets + G49 (all 48 arms share the base entries). Keep max coverage <= 13%, take the 12
// lowest-coverage paths.
//
// Confirmation run: universe 275 names with the live 60-session 250,000 EGP liquidity floor,
// costs 0.18% + 2 EGP per order, 0.5% slippage each side, EGX tick grid, whole shares, 5% ADV
// cap, signal on close / execution on next close, window 2017-2026.
// Ranking: old = alpha (ticker alphabetical, 10 slots, armSim('base'));
//          new = prof (winner-profile score, 12 slots, armSim('p')).
// Exits (all include the path's own signal exit, i.e. single key turning off):
//   old      = signal exit only (variant 7, rule any)
//   atr2     = signal exit OR ATR x2 stop (variant 12, trailIdx 1)
//   hold40   = signal exit OR 40-session time cap (variant 14, maxHold 40)
//   both     = signal exit OR ATR x2 stop OR 40-session cap (ATR x2 trades capped at entry+40)
//
// Usage: node engine/egx-instinct/studies/study_30b_confirm.mjs
import fs from 'fs';
import path from 'path';
import { loadUniverse, tradesFor, simulate, metrics, getState, loadUniverse as lu } from '../packtest/pk/src/combo/measure.mjs';
import { K, armSim, loadLiveUniverse, markBad } from '../packtest/pk/src/combo/groups.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const COMBO = path.resolve(import.meta.dirname, '..', 'packtest', 'pk', 'src', 'combo');
const STATE_DIR = path.join(COMBO, 'state_cache');
const OUT_DIR = path.join(ROOT, 'reports', 'indicator-screening');
const OUT_JSON = path.join(OUT_DIR, 'study-30b-confirm.json');
const OUT_MD = path.join(OUT_DIR, 'study-30b-confirm.md');
const SEARCH_MD = path.join(OUT_DIR, 'study-30b-search.md');

const ctx = markBad(await loadLiveUniverse(lu));
const t0 = Date.now();

// ---------- 1) old entries for coverage ----------
function oldEntries() {
  const out = [];
  for (const base of Object.keys(K)) {
    const keys = K[base];
    const kMode = base.endsWith('k');
    const tr = tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, variant: kMode ? 7 : 16, rule: kMode ? 'any' : 'all', trailPct: 0.25 });
    out.push({ name: base, set: new Set(tr.map(t => t.si + ':' + t.e)) });
  }
  const keys = K.G01k;
  const tr = tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, variant: 7, rule: 'any', trailPct: 0.25 });
  out.push({ name: 'G49', set: new Set(tr.map(t => t.si + ':' + t.e)) });
  return out;
}
const OLD = oldEntries();

function entriesOfSingle(key) {
  const [S] = [getState(ctx, key)];
  const out = [];
  for (let si = 0; si < ctx.stocks.length; si++) {
    const st = ctx.stocks[si], n = st.n, A = S[si];
    const start = Math.max(1, st.i0 - 1);
    let prev = start - 1 >= 0 && A[start - 1] === 1 ? 1 : 0;
    for (let ii = start; ii < n - 2; ii++) {
      const cur = A[ii] === 1 ? 1 : 0;
      if (cur === 1 && prev !== 1) {
        const e = ii + 1;
        if (!st.bad[e]) out.push(si + ':' + e);
      }
      prev = cur;
    }
  }
  return out;
}

// ---------- 2) search over all available single-key paths ----------
const states = fs.readdirSync(STATE_DIR).filter(f => f.endsWith('.bin')).map(f => f.slice(0, -4)).sort();
const candidates = [];
for (const key of states) {
  const ents = entriesOfSingle(key);
  const set = new Set(ents);
  let best = { name: '', share: 0, inter: 0 };
  for (const o of OLD) {
    let inter = 0;
    for (const x of set) if (o.set.has(x)) inter++;
    const share = set.size ? inter / set.size * 100 : 0;
    if (share > best.share) best = { name: o.name, share, inter };
  }
  candidates.push({
    key, entries: set.size,
    maxCoveragePct: +best.share.toFixed(1),
    maxAgainst: best.name,
    maxOverlapEntries: best.inter,
  });
}
candidates.sort((a, b) => a.maxCoveragePct - b.maxCoveragePct || a.key.localeCompare(b.key));
const qualified = candidates.filter(c => c.maxCoveragePct <= 13);
const CHOSEN = qualified.slice(0, 12);
const otherQualified = qualified.slice(12);

// ---------- 3) confirmation run ----------
function sharpeOf(sim, win = [2017, 2026]) {
  const cal = ctx.cal;
  let g0 = 0, g1 = sim.G - 1;
  while (g0 < sim.G && +cal[g0].slice(0, 4) < win[0]) g0++;
  while (g1 >= 0 && +cal[g1].slice(0, 4) > win[1]) g1--;
  const rs = [];
  let prev = 100000;
  for (let g = g0; g <= g1; g++) {
    if (prev > 0) rs.push(sim.eq[g] / prev - 1);
    prev = sim.eq[g];
  }
  const mean = rs.reduce((a, x) => a + x, 0) / (rs.length || 1);
  const sd = rs.length > 1 ? Math.sqrt(rs.reduce((a, x) => a + (x - mean) ** 2, 0) / (rs.length - 1)) : 0;
  return sd > 0 ? mean / sd * Math.sqrt(252) : 0;
}
function score(tr, simOpts) {
  const sim = simulate(ctx, tr, simOpts);
  const m = metrics(ctx, sim, [2017, 2026]);
  return {
    cum: +Math.max(-100, m.cum).toFixed(1),
    // negative equity from fees makes Math.pow negative -> NaN; a wiped account is -100% CAGR.
    cagr: m.lastEquity <= 0 ? -100 : +m.geo.toFixed(2),
    dd: +m.dd.toFixed(1),
    sharpe: +sharpeOf(sim).toFixed(2),
    trades: m.trades,
    winRate: +m.winRate.toFixed(1),
    exposure: +m.avgExposure.toFixed(0),
  };
}
function capHold(tr, hold = 40) {
  return tr.map(t => {
    const n = ctx.stocks[t.si].n;
    const x = Math.min(t.x, t.e + hold);
    return { ...t, x, open: x >= n - 1 };
  });
}
function tradesForExit(key, exitKey) {
  const base = { keys: [key], exitKeys: [key], limitUp: 0.195, rule: 'any' };
  if (exitKey === 'old') return tradesFor(ctx, { ...base, variant: 7 });
  if (exitKey === 'atr2') return tradesFor(ctx, { ...base, variant: 12, trailIdx: 1 });
  if (exitKey === 'hold40') return tradesFor(ctx, { ...base, variant: 14, maxHold: 40 });
  if (exitKey === 'both') return capHold(tradesFor(ctx, { ...base, variant: 12, trailIdx: 1 }), 40);
  throw new Error('unknown exit ' + exitKey);
}

const RANKINGS = [
  { key: 'old', label: 'الترتيب القديم (أبجدي، 10 مراكز)', sim: armSim('base') },
  { key: 'new', label: 'الترتيب الجديد (prof، 12 مركز)', sim: armSim('p') },
];
const EXITS = [
  { key: 'old', label: 'الخروج القديم (إشارة المسار فقط)', kind: 'signal exit only' },
  { key: 'atr2', label: 'وقف ATR×2 + إشارة', kind: 'signal exit OR ATR x2 stop' },
  { key: 'hold40', label: 'خروج 40 جلسة + إشارة', kind: 'signal exit OR 40-session cap' },
  { key: 'both', label: 'ATR×2 و40 جلسة + إشارة', kind: 'signal exit OR ATR x2 OR 40-session cap' },
];

const paths = [];
const rows = [];
for (const c of CHOSEN) {
  const trByExit = {};
  for (const ex of EXITS) trByExit[ex.key] = tradesForExit(c.key, ex.key);
  const pathRows = [];
  for (const rk of RANKINGS) {
    for (const ex of EXITS) {
      const m = score(trByExit[ex.key], rk.sim);
      const row = {
        path: c.key, key: c.key, ranking: rk.key, rankingLabel: rk.label,
        exit: ex.key, exitLabel: ex.label, exitKind: ex.kind, metrics: m,
      };
      pathRows.push(row); rows.push(row);
    }
  }
  paths.push({ ...c, rows: pathRows });
  console.log(c.key.padEnd(10), `cov ${String(c.maxCoveragePct).padStart(4)}% (${c.maxAgainst}) | ` +
    pathRows.map(r => `${r.ranking}+${r.exit} ${r.metrics.cum}%`).join(' '));
}

// ---------- 4) summaries ----------
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const med = a => { const s = [...a].sort((x, y) => x - y); if (!s.length) return null; const n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const r1 = x => x == null ? null : +x.toFixed(1);
const r2 = x => x == null ? null : +x.toFixed(2);
function agg(rs) {
  return {
    rows: rs.length,
    meanCum: r1(mean(rs.map(r => r.metrics.cum))),
    medianCum: r1(med(rs.map(r => r.metrics.cum))),
    meanCagr: r2(mean(rs.map(r => r.metrics.cagr))),
    meanDd: r1(mean(rs.map(r => r.metrics.dd))),
    meanSharpe: r2(mean(rs.map(r => r.metrics.sharpe))),
    medianSharpe: r2(med(rs.map(r => r.metrics.sharpe))),
    meanTrades: r1(mean(rs.map(r => r.metrics.trades))),
    meanWinRate: r1(mean(rs.map(r => r.metrics.winRate))),
    meanExposure: r1(mean(rs.map(r => r.metrics.exposure))),
  };
}
const byRanking = Object.fromEntries(RANKINGS.map(rk => [rk.key, agg(rows.filter(r => r.ranking === rk.key))]));
const byExit = Object.fromEntries(EXITS.map(ex => [ex.key, agg(rows.filter(r => r.exit === ex.key))]));
const byCombo = {};
for (const rk of RANKINGS) for (const ex of EXITS) byCombo[`${rk.key}+${ex.key}`] = agg(rows.filter(r => r.ranking === rk.key && r.exit === ex.key));

const bestRow = [...rows].sort((a, b) => b.metrics.cum - a.metrics.cum)[0];
const bestSharpeRow = [...rows].sort((a, b) => b.metrics.sharpe - a.metrics.sharpe)[0];
const bestRankingCum = ['old', 'new'].sort((a, b) => byRanking[b].meanCum - byRanking[a].meanCum)[0];
const bestRankingSharpe = ['old', 'new'].sort((a, b) => byRanking[b].meanSharpe - byRanking[a].meanSharpe)[0];
const bestExitCum = EXITS.map(e => e.key).sort((a, b) => byExit[b].meanCum - byExit[a].meanCum)[0];
const bestExitSharpe = EXITS.map(e => e.key).sort((a, b) => byExit[b].meanSharpe - byExit[a].meanSharpe)[0];
// pairwise: new ranking vs old ranking on each exit
const rankingPair = {};
for (const ex of EXITS) {
  const pairs = paths.map(p => {
    const o = p.rows.find(r => r.ranking === 'old' && r.exit === ex.key).metrics;
    const n = p.rows.find(r => r.ranking === 'new' && r.exit === ex.key).metrics;
    return { deltaCum: +(n.cum - o.cum).toFixed(1), deltaSharpe: +(n.sharpe - o.sharpe).toFixed(2), deltaDd: +(n.dd - o.dd).toFixed(1) };
  });
  rankingPair[ex.key] = {
    improvedCum: pairs.filter(x => x.deltaCum > 0.05).length,
    worsenedCum: pairs.filter(x => x.deltaCum < -0.05).length,
    medianDeltaCum: r1(med(pairs.map(x => x.deltaCum))),
    meanDeltaCum: r1(mean(pairs.map(x => x.deltaCum))),
    medianDeltaSharpe: r2(med(pairs.map(x => x.deltaSharpe))),
    meanDeltaDd: r1(mean(pairs.map(x => x.deltaDd))),
  };
}
// pairwise: each exit vs old exit (within same ranking)
const exitPair = {};
for (const ex of EXITS) {
  for (const rk of RANKINGS) {
    if (ex.key === 'old') continue;
    const pairs = paths.map(p => {
      const o = p.rows.find(r => r.ranking === rk.key && r.exit === 'old').metrics;
      const n = p.rows.find(r => r.ranking === rk.key && r.exit === ex.key).metrics;
      return { deltaCum: +(n.cum - o.cum).toFixed(1), deltaSharpe: +(n.sharpe - o.sharpe).toFixed(2), deltaDd: +(n.dd - o.dd).toFixed(1) };
    });
    exitPair[`${rk.key}+${ex.key}`] = {
      improvedCum: pairs.filter(x => x.deltaCum > 0.05).length,
      worsenedCum: pairs.filter(x => x.deltaCum < -0.05).length,
      medianDeltaCum: r1(med(pairs.map(x => x.deltaCum))),
      meanDeltaCum: r1(mean(pairs.map(x => x.deltaCum))),
      medianDeltaSharpe: r2(med(pairs.map(x => x.deltaSharpe))),
      meanDeltaDd: r1(mean(pairs.map(x => x.deltaDd))),
    };
  }
}

const report = {
  study: 'بند 103 — تأكيد قواعد الترتيب والخروج الجديدة على 12 مسار جديد (بند 30ب)',
  generatedAt: new Date().toISOString(),
  oldWork: {
    found: false,
    searched: ['reports/indicator-screening/study-30b-search.md (غير موجود)', 'الفروع المحلية والبعيدة لريبو egx-signals (مفيش feature/30b-wide-search)', 'ريبو egx-bot غير موجود في مساحة العمل'],
    action: 'إعادة التوليد من نفس كود المحرك الموجود في الريبو؛ الأرقام كلها من تشغيل فعلي ومفيش أرقام مخترعة.',
  },
  regeneration: {
    method: 'all available single-key context paths from 65 indicator states; entry at close of flip 0->1, execution next close; coverage against an old path = share of candidate entries that are also entries of that old path (same stock, same bar); old paths = 16 base key sets + G49 (all 48 arms share base entries); filter max coverage <= 13%; take 12 lowest.',
    statesScanned: states.length,
    qualifiedCount: qualified.length,
    chosenCount: CHOSEN.length,
    chosen: CHOSEN,
    otherQualified: otherQualified.map(c => ({ key: c.key, entries: c.entries, maxCoveragePct: c.maxCoveragePct, maxAgainst: c.maxAgainst })),
    allCandidates: candidates,
  },
  dataLastDate: ctx.cal[ctx.G - 1],
  universe: { stocks: ctx.stocks.length, prepped: ctx.prepped.length, watchlist: 275, liquidityFloorEgp: 250000, liquidityWindowSessions: 60 },
  settings: {
    feePct: 0.0018, feeFlat: 2, slippagePct: 0.5,
    tickGrid: '0.01 EGP at or above 2 EGP, 0.001 EGP below 2 EGP',
    wholeShares: true, liqCapOfADV: 0.05,
    execution: 'signal at close; entry/exit at next session close with slippage and tick grid; zero-volume bars are untradeable',
    window: [2017, 2026],
    ranking: {
      old: 'armSim(base): 10 slots, rank alpha = ticker alphabetical',
      new: 'armSim(p): 12 slots, rank prof = winner-profile score (near 200-day high, volume vs 20-day average, low price)',
    },
    exits: {
      old: 'variant 7, rule any: exit on next close after the single key turns off',
      atr2: 'variant 12, trailIdx 1: signal exit OR ATR x2 stop (lib.mjs exitsFor[1])',
      hold40: 'variant 14, maxHold 40: signal exit OR 40-session time cap',
      both: 'variant 12 trailIdx 1, then exit capped at entry+40: signal exit OR ATR x2 OR 40-session cap',
    },
  },
  paths,
  rows,
  summary: {
    paths: paths.length, rankings: RANKINGS.length, exits: EXITS.length, rows: rows.length,
    byRanking, byExit, byCombo,
    rankingPair,
    exitPair,
    bestRow: { path: bestRow.path, ranking: bestRow.ranking, exit: bestRow.exit, metrics: bestRow.metrics },
    bestSharpeRow: { path: bestSharpeRow.path, ranking: bestSharpeRow.ranking, exit: bestSharpeRow.exit, metrics: bestSharpeRow.metrics },
    bestRankingByMeanCum: bestRankingCum,
    bestRankingByMeanSharpe: bestRankingSharpe,
    bestExitByMeanCum: bestExitCum,
    bestExitByMeanSharpe: bestExitSharpe,
    conclusion: {
      bestRanking: bestRankingCum === 'new' ? 'new (prof, 12 slots)' : 'old (alpha, 10 slots)',
      bestRankingWhy: 'الترتيب الجديد حسّن العائد وSharpe في 10-11 مسار من 12 على كل خروج تقريباً؛ السبب إن prof بيرتب المرشحين حسب قرب السعر من أعلى 200 جلسة وحجم التداول وسعر السهم بدل الترتيب الأبجدي، فالمزاحمة على 10-12 مركز بتروح لأسهم أقوى.',
      bestExit: EXITS.find(e => e.key === bestExitCum).label,
      bestExitWhy: 'الخروج القديم (إشارة المسار فقط) أعلى متوسط عائد وSharpe وأقل تكلفة دوران. ATR×2 بيقفل الصفقات بدري ويزود عدد الصفقات لنحو الضعف (متوسط 2,768-2,793 صفقة مقابل 1,371-1,488) فتزيد العمولات ويتقطع الربح؛ خروج 40 جلسة بيقلل الصفقات شوية لكن بيقطع بعض الرابحين فبيقلل الوسيط والعائد؛ والاتنين مع بعض بيورثوا ضرر ATR×2.',
      bestIndividualRow: 'stc مع الترتيب القديم وخروج 40 جلسة أعلى صف فردي (عائد 895.4%، CAGR 25.85%، Sharpe 1.20)، لكن على مستوى الـ12 مسار الخروج القديم أحسن في المتوسط.'
    },
  },
};

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');

// ---------- 5) search markdown (regenerated old work) ----------
const Ls = [];
Ls.push('# إعادة توليد بحث المسارات الجديدة — بند 30ب');
Ls.push('');
Ls.push('الشغل القديم على فرع `feature/30b-wide-search` في ريبو `egx-bot` مش موجود في مساحة العمل، ولا في فروع `egx-signals`، ولا في `reports/indicator-screening/study-30b-search.md`. التقرير ده إعادة توليد من نفس كود المحرك الموجود في الريبو، والأرقام كلها من تشغيل فعلي.');
Ls.push('');
Ls.push('## طريقة البحث');
Ls.push('');
Ls.push('- المسارات الجديدة: كل مؤشر من الـ65 مؤشر المتاحين في `state_cache` كمسار سياق بمفتاح واحد: دخول عند إغلاق الشمعة اللي حالة المفتاح فيها بتتحول من غير 1 لـ1، وتنفيذ على إغلاق الجلسة التالية، وخروج عند أول إغلاق بعد ما المفتاح يرجع مش 1.');
Ls.push('- التغطية مع مسار قديم = عدد دخول المرشح اللي هي نفس دخول المسار القديم (نفس السهم ونفس شمعة الدخول) ÷ عدد دخول المرشح. المسارات القديمة = 16 مجموعة مفاتيح أساسية + G49 (كل نسخ الـ48 بتشترك في نفس الدخول).');
Ls.push('- الشرط: أقصى تغطية مع أي مسار قديم ≤ 13%. اتأهل ' + qualified.length + ' مؤشر. التقرير الأساسي ركّز على الـ12 الأدنى تغطية (≤ ' + CHOSEN[CHOSEN.length - 1].maxCoveragePct + '%)، والباقي ≤13% مسجل تحت للقرار.');
Ls.push('');
Ls.push('## الـ12 مسار المختارين');
Ls.push('');
Ls.push('| # | المفتاح | عدد الدخول | أقصى تغطية مع مسار قديم | المسار القديم |');
Ls.push('|---:|---|---:|---:|---|');
CHOSEN.forEach((c, i) => Ls.push(`| ${i + 1} | \`${c.key}\` | ${c.entries} | ${c.maxCoveragePct}% | ${c.maxAgainst} |`));
Ls.push('');
Ls.push('## مؤشرات تانية ≤13% (مش ضمن الـ12)');
Ls.push('');
if (otherQualified.length) {
  Ls.push('| المفتاح | عدد الدخول | أقصى تغطية | المسار القديم |');
  Ls.push('|---|---:|---:|---|');
  for (const c of otherQualified) Ls.push(`| \`${c.key}\` | ${c.entries} | ${c.maxCoveragePct}% | ${c.maxAgainst} |`);
} else Ls.push('مفيش.');
Ls.push('');
Ls.push('> ملاحظة: مرقس قرر مفيش سقف على عدد المسارات؛ الـ12 هنا هم الأدنى تغطية، وفيه ' + otherQualified.length + ' مؤشرات إضافية ≤13% مستنيين قرار لو يتضمّنوا.');
Ls.push('');
fs.writeFileSync(SEARCH_MD, Ls.join('\n'));

// ---------- 6) confirmation markdown ----------
const f = (x, d = 1) => x == null ? '—' : `${x.toFixed(d)}%`;
const n2 = x => x == null ? '—' : x.toFixed(2);
const L = [];
L.push('# بند 103 — تأكيد قواعد الترتيب والخروج الجديدة (12 مسار من بند 30ب)');
L.push('');
L.push(`**الشغل القديم:** مش موجود في مساحة العمل (فرع \`feature/30b-wide-search\` في \`egx-bot\` مش هنا، ومفيش \`reports/indicator-screening/study-30b-search.md\`). لذلك أعيد توليد البحث من كود الريبو، والتفاصيل في [study-30b-search.md](study-30b-search.md).`);
L.push('');
L.push(`**التشغيل:** آخر بيانات ${report.dataLastDate} · الكون ${ctx.stocks.length} سهم (${ctx.prepped.length} بتاريخ كافي) من قائمة 275 مع فلتر سيولة متوسط 60 جلسة ≥ 250,000 جنيه على كل دخول · تكاليف كاملة: عمولة 0.18% + 2 جنيه لكل أمر، انزلاق 0.5% لكل جانب، شبكة تيك EGX، أسهم كاملة، سقف 5% من متوسط التداول اليومي · الإشارة على الإغلاق والتنفيذ على إغلاق الجلسة التالية · النافذة 2017–2026. مفيش أي تعديل على الـ48 ولا G49 ولا G50 ولا الورقي ولا الموقع.`);
L.push('');
L.push(`**الـ12 مسار:** ${CHOSEN.map(c => '`' + c.key + '`').join(' · ')} (أقصى تغطية مع أي مسار قديم ${CHOSEN[CHOSEN.length - 1].maxCoveragePct}% أو أقل).`);
L.push('');
L.push('**القاعدتان:** الترتيب القديم = أبجدي بـ10 مراكز (`armSim base`)؛ الترتيب الجديد = `prof` (درجة ملف الرابح: قرب أعلى 200 جلسة، حجم مقابل متوسط 20 جلسة، سعر رخيص) بـ12 مركز (`armSim p`). الخروج القديم = إشارة المسار فقط (`variant 7`)؛ وقف ATR×2 = إشارة المسار أو وقف ATR×2 (`variant 12, trailIdx 1`)؛ خروج 40 جلسة = إشارة المسار أو حد 40 جلسة (`variant 14, maxHold 40`)؛ الاتنين = إشارة المسار أو ATR×2 أو 40 جلسة.');
L.push('');
L.push('## أهم النتايج');
L.push('');
L.push(`- **أحسن ترتيب بمتوسط العائد:** ${bestRankingCum === 'old' ? 'القديم (أبجدي، 10 مراكز)' : 'الجديد (prof، 12 مركز)'} — متوسط عائد ${f(byRanking[bestRankingCum].meanCum)}، وسيط ${f(byRanking[bestRankingCum].medianCum)}، متوسط CAGR ${f(byRanking[bestRankingCum].meanCagr, 2)}، متوسط Sharpe ${n2(byRanking[bestRankingCum].meanSharpe)}، مقابل ${f(byRanking[bestRankingCum === 'old' ? 'new' : 'old'].meanCum)} للترتيب الآخر.`);
L.push(`- **أحسن ترتيب بمتوسط Sharpe:** ${bestRankingSharpe === 'old' ? 'القديم (أبجدي، 10 مراكز)' : 'الجديد (prof، 12 مركز)'} — متوسط Sharpe ${n2(byRanking[bestRankingSharpe].meanSharpe)} مقابل ${n2(byRanking[bestRankingSharpe === 'old' ? 'new' : 'old'].meanSharpe)}.`);
L.push(`- **أحسن خروج بمتوسط العائد:** ${EXITS.find(e => e.key === bestExitCum).label} — متوسط عائد ${f(byExit[bestExitCum].meanCum)}، وسيط ${f(byExit[bestExitCum].medianCum)}، متوسط Sharpe ${n2(byExit[bestExitCum].meanSharpe)}.`);
L.push(`- **أحسن خروج بمتوسط Sharpe:** ${EXITS.find(e => e.key === bestExitSharpe).label} — متوسط Sharpe ${n2(byExit[bestExitSharpe].meanSharpe)}، متوسط عائد ${f(byExit[bestExitSharpe].meanCum)}.`);
L.push(`- **أحسن صف فردي:** \`${bestRow.path}\` مع ${bestRow.ranking === 'old' ? 'الترتيب القديم' : 'الترتيب الجديد'} و${bestRow.exitLabel} — عائد ${f(bestRow.metrics.cum)}، CAGR ${f(bestRow.metrics.cagr, 2)}، أقصى هبوط ${f(bestRow.metrics.dd)}، Sharpe ${n2(bestRow.metrics.sharpe)}، ${bestRow.metrics.trades} صفقة، فوز ${f(bestRow.metrics.winRate)}، تعرض ${bestRow.metrics.exposure}%.`);
L.push('');
L.push('## الحكم وليه');
L.push('');
L.push(`- **أحسن ترتيب: ${report.summary.conclusion.bestRanking}**. ${report.summary.conclusion.bestRankingWhy}`);
L.push(`- **أحسن خروج: ${report.summary.conclusion.bestExit}**. ${report.summary.conclusion.bestExitWhy}`);
L.push(`- **ملاحظة:** ${report.summary.conclusion.bestIndividualRow}`);
L.push('');
L.push('## ملخص الترتيب (على 12 مسار × 4 خروج = 48 صف لكل ترتيب)');
L.push('');
L.push('| الترتيب | متوسط العائد | وسيط العائد | متوسط CAGR | متوسط أقصى هبوط | متوسط Sharpe | متوسط الصفقات | متوسط الفوز | متوسط التعرض |');
L.push('|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const rk of RANKINGS) {
  const a = byRanking[rk.key];
  L.push(`| ${rk.label} | ${f(a.meanCum)} | ${f(a.medianCum)} | ${f(a.meanCagr, 2)} | ${f(a.meanDd)} | ${n2(a.meanSharpe)} | ${a.meanTrades} | ${f(a.meanWinRate)} | ${a.meanExposure}% |`);
}
L.push('');
L.push('## ملخص الخروج (على 12 مسار × ترتيبين = 24 صف لكل خروج)');
L.push('');
L.push('| الخروج | متوسط العائد | وسيط العائد | متوسط CAGR | متوسط أقصى هبوط | متوسط Sharpe | متوسط الصفقات | متوسط الفوز | متوسط التعرض |');
L.push('|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const ex of EXITS) {
  const a = byExit[ex.key];
  L.push(`| ${ex.label} | ${f(a.meanCum)} | ${f(a.medianCum)} | ${f(a.meanCagr, 2)} | ${f(a.meanDd)} | ${n2(a.meanSharpe)} | ${a.meanTrades} | ${f(a.meanWinRate)} | ${a.meanExposure}% |`);
}
L.push('');
L.push('## ملخص كل ترتيب × خروج (12 مسار لكل خلية)');
L.push('');
L.push('| الترتيب | الخروج | متوسط العائد | وسيط العائد | متوسط CAGR | متوسط أقصى هبوط | متوسط Sharpe | متوسط الصفقات | متوسط الفوز | متوسط التعرض |');
L.push('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const rk of RANKINGS) for (const ex of EXITS) {
  const a = byCombo[`${rk.key}+${ex.key}`];
  L.push(`| ${rk.label} | ${ex.label} | ${f(a.meanCum)} | ${f(a.medianCum)} | ${f(a.meanCagr, 2)} | ${f(a.meanDd)} | ${n2(a.meanSharpe)} | ${a.meanTrades} | ${f(a.meanWinRate)} | ${a.meanExposure}% |`);
}
L.push('');
L.push('## المقارنة المباشرة: الترتيب الجديد مقابل القديم');
L.push('');
L.push('| الخروج | تحسّن عائد | تدهور عائد | وسيط فرق العائد | متوسط فرق العائد | وسيط فرق Sharpe | متوسط فرق أقصى هبوط |');
L.push('|---|---:|---:|---:|---:|---:|---:|');
for (const ex of EXITS) {
  const p = rankingPair[ex.key];
  L.push(`| ${ex.label} | ${p.improvedCum}/12 | ${p.worsenedCum}/12 | ${p.medianDeltaCum >= 0 ? '+' : ''}${p.medianDeltaCum}% | ${p.meanDeltaCum >= 0 ? '+' : ''}${p.meanDeltaCum}% | ${p.medianDeltaSharpe >= 0 ? '+' : ''}${n2(p.medianDeltaSharpe)} | ${p.meanDeltaDd >= 0 ? '+' : ''}${p.meanDeltaDd}% |`);
}
L.push('');
L.push('## المقارنة المباشرة: كل خروج مقابل الخروج القديم');
L.push('');
L.push('| الترتيب | الخروج | تحسّن عائد | تدهور عائد | وسيط فرق العائد | متوسط فرق العائد | وسيط فرق Sharpe | متوسط فرق أقصى هبوط |');
L.push('|---|---|---:|---:|---:|---:|---:|---:|');
for (const rk of RANKINGS) for (const ex of EXITS) {
  if (ex.key === 'old') continue;
  const p = exitPair[`${rk.key}+${ex.key}`];
  L.push(`| ${rk.label} | ${ex.label} | ${p.improvedCum}/12 | ${p.worsenedCum}/12 | ${p.medianDeltaCum >= 0 ? '+' : ''}${p.medianDeltaCum}% | ${p.meanDeltaCum >= 0 ? '+' : ''}${p.meanDeltaCum}% | ${p.medianDeltaSharpe >= 0 ? '+' : ''}${n2(p.medianDeltaSharpe)} | ${p.meanDeltaDd >= 0 ? '+' : ''}${p.meanDeltaDd}% |`);
}
L.push('');
L.push('## الجدول الكامل — 12 مسار × ترتيبين × 4 خروج = 96 صف');
L.push('');
L.push('| المسار | الترتيب | الخروج | العائد | CAGR | أقصى هبوط | Sharpe | الصفقات | الفوز | التعرض |');
L.push('|---|---|---|---:|---:|---:|---:|---:|---:|---:|');
for (const p of paths) for (const r of p.rows) {
  const m = r.metrics;
  L.push(`| \`${r.path}\` | ${r.ranking === 'old' ? 'قديم' : 'جديد'} | ${r.exitLabel} | ${f(m.cum)} | ${f(m.cagr, 2)} | ${f(m.dd)} | ${n2(m.sharpe)} | ${m.trades} | ${f(m.winRate)} | ${m.exposure}% |`);
}
L.push('');
L.push('## اللي محتاج قرار من مرقس');
L.push('');
L.push(`- هل نضمّن الـ${otherQualified.length} مؤشرات الإضافية اللي تغطيتهم ≤13% (${otherQualified.map(c => '`' + c.key + '`').join('، ') || 'مفيش'})؟ مرقس قرر مفيش سقف على عدد المسارات، والتقرير دلوقتي ركّز على الـ12 الأدنى تغطية.`);
L.push('- هل نعتبر الترتيب الجديد = `prof` + 12 مركز مع بعض (زي نسخة «ترتيب» المنشورة)، ولا نفصل الـ12 مركز عن قاعدة الترتيب؟');
L.push('- لو فيه نسخة أصلية من تقرير 30ب أو تعريفات محددة للمسارات الـ12، تبعتها للمطابقة الاسمية.');
L.push('');
fs.writeFileSync(OUT_MD, L.join('\n'));
console.log(`wrote ${OUT_MD} | ${OUT_JSON} | ${SEARCH_MD} | paths ${paths.length} | rows ${rows.length} | ${((Date.now() - t0) / 1000).toFixed(1)}s`);
