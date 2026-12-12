// دراسة فرز الصفقات: نتدرب على 2017-2021 ونتحقق على 2022-2026.
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics, TICK, SPEC } from './measure.mjs';

const G = {
  G01: ['dcmid', 'emax_50_200', 'radarS', 'rtx'], G02: ['blackflag', 'dcmid', 'radarT', 'rtx'],
  G03: ['dcmid', 'obvfc', 'rtx', 'volob'], G04: ['bayes_int', 'smctl', 'trendmagic'],
  G05: ['btm', 'scalp'], G06: ['ema73050200', 'rtx', 'smctl', 'trendmagic'],
  G07: ['ats', 'pac', 'volob'], G08: ['apex', 'smctl', 'trendmagic'],
  G09: ['ats', 'frama', 'obvfc'], G10: ['ats', 'bayes_int', 'blackflag', 'frama'],
  G11: ['lnl', 'mso'], G11b: ['lnl80', 'mso'],
};
const KL = { G01: 'dcmid,emax_50_200,radarS,rtx', G06: 'ema73050200,rtx,smctl,trendmagic', G09: 'ats,frama,obvfc', G10: 'ats,bayes_int,blackflag,frama' };

const ctx = await loadUniverse({ floorEgp: 0 });
for (const st of ctx.stocks) {
  const bad = new Uint8Array(st.n);
  for (let i = 0; i < st.n; i++) {
    const b = st.bars[i];
    if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1;
    if (st.bad[i]) bad[i] = 1;
  }
  st.bad = bad;
}

const egxDate = ctx.egx.map(r => r[0]);
const egxVal = ctx.egx.map(r => r[1]);
const egxSma = {};
for (let i = 0; i < egxDate.length; i++) {
  if (i >= 199) { let s = 0; for (let j = i - 199; j <= i; j++) s += egxVal[j]; egxSma[egxDate[i]] = s / 200; }
}
function egxAt(date) {
  let lo = 0, hi = egxDate.length - 1, best = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (egxDate[m] <= date) { best = m; lo = m + 1; } else hi = m - 1; }
  return best;
}

const byKey = new Map();
const groups = [...Object.keys(G), ...Object.keys(KL)];
for (const g of groups) {
  let tr;
  if (G[g]) tr = tradesFor(ctx, { keys: G[g], exitKeys: G[g], limitUp: 0.195, variant: 16, rule: 'all', trailPct: 0.25 });
  else { const keys = KL[g].split(','); tr = tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, variant: 7, rule: 'any', trailPct: 0.25 }); }
  for (const t of tr) {
    const k = t.si + ':' + t.e;
    let rec = byKey.get(k);
    if (!rec) { rec = { g, t, nG: 0, gs: [] }; byKey.set(k, rec); }
    rec.nG++; rec.gs.push(g);
  }
}

function featOf(si, e) {
  const st = ctx.stocks[si];
  if (e < 200 || !(st.c[e] > 0)) return null;
  const c = st.c[e];
  const val = i => st.c[i] * st.bars[i][5];
  let v20 = 0; for (let j = e - 19; j <= e; j++) v20 += val(j);
  let hi200 = 0; for (let j = e - 199; j <= e; j++) if (st.c[j] > hi200) hi200 = st.c[j];
  let tr1 = 0;
  for (let j = e - 60; j <= e; j++) tr1 += Math.max(0, Math.max(st.bars[j][2] - st.bars[j][3], Math.abs(st.bars[j][2] - st.bars[j - 1][4])));
  let lastBig = -9999;
  for (let j = e - 60; j <= e; j++) if (st.c[j] / st.c[j - 1] - 1 >= 0.19) lastBig = j;
  const q = ctx.gIdx[si][e];
  const date = q >= 0 ? ctx.cal[q] : st.date[e];
  const gi = egxAt(date);
  const sma = gi >= 0 ? egxSma[egxDate[gi]] : undefined;
  const egxPrev = gi - 20 >= 0 ? egxVal[gi - 20] : undefined;
  return {
    px: c,
    m5: (c / st.c[e - 5] - 1) * 100,
    m20: (c / st.c[e - 20] - 1) * 100,
    m60: (c / st.c[e - 60] - 1) * 100,
    volx: val(e) / (v20 / 20 || 1),
    fromHigh: (c / hi200 - 1) * 100,
    atr: tr1 / 61 / c * 100,
    advK: v20 / 20 / 1000,
    bigAgo: e - lastBig,
    egxAbove: sma ? (egxVal[gi] / sma - 1) * 100 : 0,
    egxM20: egxPrev ? (egxVal[gi] / egxPrev - 1) * 100 : 0,
    rBar: (c / st.c[e - 1] - 1) * 100,
    gap: (st.bars[e][1] / st.c[e - 1] - 1) * 100,
    date,
  };
}

const COST = 0.20;
const rows = [];
for (const { g, t, nG } of byKey.values()) {
  const st = ctx.stocks[t.si];
  const e = t.e, x = t.x;
  const f = featOf(t.si, e);
  if (!f) continue;
  const pxIn = TICK(st.c[e] * (1 + SPEC.SLIP));
  const pxOut = TICK(st.c[x] * (1 - SPEC.SLIP));
  const gross = (pxOut / pxIn - 1) * 100;
  rows.push({ ...f, g, nG, pct: gross - COST, gross, sess: x - e, si: t.si, e, x, year: +f.date.slice(0, 4) });
}
console.log('signals', rows.length);

const FEATS = ['px', 'm5', 'm20', 'm60', 'volx', 'fromHigh', 'atr', 'advK', 'bigAgo', 'egxAbove', 'egxM20', 'rBar', 'gap', 'nG'];
const stat = a => {
  const s = a.slice().sort((p2, q) => p2 - q);
  return { n: a.length, med: s[Math.floor(a.length / 2)], mean: a.reduce((p2, q) => p2 + q, 0) / a.length, win: 100 * a.filter(v => v > 0).length / a.length, big: 100 * a.filter(v => v > 100).length / a.length };
};

const train = rows.filter(r => r.year <= 2021);
const test = rows.filter(r => r.year >= 2022);
console.log('train', train.length, 'test', test.length);
const rep = [];
for (const k of FEATS) {
  const ww = stat(train.filter(r => r.pct > 100).map(r => r[k]));
  const ll = stat(train.filter(r => r.pct <= 0).map(r => r[k]));
  const w2 = stat(test.filter(r => r.pct > 100).map(r => r[k]));
  const l2 = stat(test.filter(r => r.pct <= 0).map(r => r[k]));
  rep.push({ feat: k, trainW: ww.med, trainL: ll.med, testW: w2.med, testL: l2.med, nW: ww.n, nL: ll.n });
}
console.log('\n== median feature: winners(>100%) vs losers(<=0) ==');
for (const r of rep) console.log(r.feat.padEnd(9), 'train', r.trainW.toFixed(2).padStart(10), 'vs', r.trainL.toFixed(2).padStart(10), '| test', r.testW.toFixed(2).padStart(10), 'vs', r.testL.toFixed(2).padStart(10));

const use = FEATS;
const mu = {}, sd = {};
for (const k of use) {
  const v = train.map(r => r[k]);
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  const s = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1;
  mu[k] = m; sd[k] = s;
}
const X = r => use.map(k => (r[k] - mu[k]) / sd[k]);
const y = r => Math.log(1 + r.pct / 100);
const p = use.length;
const A = Array.from({ length: p + 1 }, () => new Array(p + 1).fill(0));
const B = new Array(p + 1).fill(0);
for (const r of train) {
  const x = [1, ...X(r)], yy = y(r);
  for (let i = 0; i <= p; i++) { for (let j = 0; j <= p; j++) A[i][j] += x[i] * x[j]; B[i] += x[i] * yy; }
}
const LAM = train.length * 0.02;
for (let i = 1; i <= p; i++) A[i][i] += LAM;
A[0][0] += 1e-9;
const M = A.map((row, i) => [...row, B[i]]);
for (let i = 0; i <= p; i++) {
  let piv = i; for (let j = i + 1; j <= p; j++) if (Math.abs(M[j][i]) > Math.abs(M[piv][i])) piv = j;
  const tmp = M[i]; M[i] = M[piv]; M[piv] = tmp;
  const d = M[i][i]; for (let j = i; j <= p + 1; j++) M[i][j] /= d;
  for (let j = 0; j <= p; j++) if (j !== i) { const f = M[j][i]; if (f) for (let k2 = i; k2 <= p + 1; k2++) M[j][k2] -= f * M[i][k2]; }
}
const w = M.map(row => row[p + 1]);
const score = r => { const x = [1, ...X(r)]; let s = 0; for (let i = 0; i <= p; i++) s += w[i] * x[i]; return s; };
console.log('\n== weights (per 1 sd) ==');
use.forEach((k, i) => console.log('  ', k.padEnd(9), w[i + 1].toFixed(4)));
console.log('   intercept', w[0].toFixed(4));

function deciles(set, label) {
  const s = set.slice().sort((a, b) => score(a) - score(b));
  const per = Math.floor(s.length / 10);
  console.log('\n== deciles on ' + label + ' (1 worst, 10 best) ==');
  const out = [];
  for (let i = 0; i < 10; i++) {
    const seg = s.slice(i * per, i === 9 ? s.length : (i + 1) * per);
    const st = stat(seg.map(r => r.pct));
    out.push({ d: i + 1, n: seg.length, mean: +st.mean.toFixed(1), med: +st.med.toFixed(1), win: +st.win.toFixed(0), big: +st.big.toFixed(1) });
    console.log('  d' + String(i + 1).padStart(2) + '  n ' + String(seg.length).padStart(5) + '  mean ' + String(out[i].mean).padStart(7) + '  med ' + String(out[i].med).padStart(7) + '  win% ' + String(out[i].win).padStart(3) + '  >100% ' + String(out[i].big).padStart(4));
  }
  return out;
}
const decTrain = deciles(train, 'TRAIN 2017-2021');
const decTest = deciles(test, 'TEST 2022-2026');

fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/quality.json', JSON.stringify({ rep, use, decTrain, decTest, coef: use.map((k, i) => ({ k, b: w[i + 1] })), intercept: w[0], mu, sd }, null, 1));

const thr = (() => { const s = train.map(score).sort((a, b) => a - b); return s[Math.floor(s.length * 0.6)]; })();
console.log('\nthr (train 60th pct)', thr.toFixed(3));
const simOpts = { slots: 10, feePct: 0.0018, feeFlat: 2, rank: 'prof' };
const out = [];
for (const g of groups) {
  const all = rows.filter(r => r.g === g);
  const mk = list => list.map(r => ({ si: r.si, e: r.e, x: r.x }));
  const baseList = all.filter(r => r.year >= 2022);
  const keepList = baseList.filter(r => score(r) >= thr);
  const s1 = simulate(ctx, mk(baseList), simOpts);
  const s2 = simulate(ctx, mk(keepList), simOpts);
  const m1 = metrics(ctx, s1, [2022, 2026]), m2 = metrics(ctx, s2, [2022, 2026]);
  out.push({ g, base: { cum: +m1.cum.toFixed(0), win: +m1.winRate.toFixed(0), n: m1.trades, dd: +m1.dd.toFixed(0) }, filt: { cum: +m2.cum.toFixed(0), win: +m2.winRate.toFixed(0), n: m2.trades, dd: +m2.dd.toFixed(0) } });
  console.log(g.padEnd(5), 'base cum', String(m1.cum.toFixed(0)).padStart(7), 'win', m1.winRate.toFixed(0).padStart(3), 'n', String(m1.trades).padStart(4), '| filt cum', String(m2.cum.toFixed(0)).padStart(7), 'win', m2.winRate.toFixed(0).padStart(3), 'n', String(m2.trades).padStart(4));
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/quality_port.json', JSON.stringify(out, null, 1));
