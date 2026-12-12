// What do the big winners have in common at entry? Pooled over all 16 groups.
import fs from 'fs';
import { loadUniverse, tradesFor } from './measure.mjs';
const ELIG = '/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets = new Map();
for (const line of fs.readFileSync(ELIG, 'utf8').trim().split('\n').slice(1)) {
  const p = line.trim().split(','); if (p[5] !== 'TRUE') continue;
  if (!sets.has(p[0])) sets.set(p[0], new Set()); sets.get(p[0]).add(p[1]);
}
const ctx = await loadUniverse({ floorEgp: 0 });
for (const st of ctx.stocks) { const bad = new Uint8Array(st.n); for (let i = 0; i < st.n; i++) { const b = st.bars[i]; if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1; } st.bad = bad; }
const G = {
 G01:['dcmid','emax_50_200','radarS','rtx'], G02:['blackflag','dcmid','radarT','rtx'],
 G03:['dcmid','obvfc','rtx','volob'], G04:['bayes_int','smctl','trendmagic'],
 G05:['btm','scalp'], G06:['ema73050200','rtx','smctl','trendmagic'],
 G07:['ats','pac','volob'], G08:['apex','smctl','trendmagic'],
 G09:['ats','frama','obvfc'], G10:['ats','bayes_int','blackflag','frama'],
 G11:['lnl','mso'], G11b:['lnl80','mso'],
};
const KL={G01:'dcmid,emax_50_200,radarS,rtx',G06:'ema73050200,rtx,smctl,trendmagic',G09:'ats,frama,obvfc',G10:'ats,bayes_int,blackflag,frama'};
const rows = [];
for (const g of Object.keys(G)) {
  const tr = tradesFor(ctx, { keys: G[g], exitKeys: G[g], limitUp: 0.195, variant: 16, rule: 'all', trailPct: 0.25 });
  for (const t of tr) rows.push({ g, t });
}
for (const g of Object.keys(KL)) {
  const keys = KL[g].split(',');
  const tr = tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, variant: 7, rule: 'any', trailPct: 0.25 });
  for (const t of tr) rows.push({ g, t });
}
// we need outcomes per trade: recompute pct from entry/exit price with slippage+tick (same as engine)
import { TICK, SPEC } from './measure.mjs';
const feat = [];
for (const { g, t } of rows) {
  const st = ctx.stocks[t.si], e = t.e, x = t.x;
  if (e < 200 || x <= e) continue;
  const pxIn = TICK(st.c[e] * (1 + SPEC.SLIP));
  const pxOut = TICK(st.c[x] * (1 - SPEC.SLIP));
  const pct = (pxOut / pxIn - 1) * 100;
  const v20 = (() => { let s = 0; for (let j = e - 19; j <= e; j++) s += st.c[j] * st.bars[j][5]; return s / 20; })();
  const vbar = st.c[e] * st.bars[e][5];
  let hi200 = 0; for (let j = e - 199; j <= e; j++) if (st.c[j] > hi200) hi200 = st.c[j];
  let tr1 = 0, lastBig = -999;
  for (let j = e - 60; j <= e; j++) { tr1 += Math.max(0, Math.max(st.bars[j][2] - st.bars[j][3], Math.abs(st.bars[j][2] - st.bars[j - 1][4]))); if (st.c[j] / st.c[j - 1] - 1 >= 0.19) lastBig = j; }
  const atr = tr1 / 61 / st.c[e] * 100;
  feat.push({
    g, pct, px: st.c[e],
    m60: (st.c[e] / st.c[e - 60] - 1) * 100,
    m20: (st.c[e] / st.c[e - 20] - 1) * 100,
    adv20: v20 / 1000,
    volx: vbar / (v20 || 1),
    atr,
    fromHigh: (st.c[e] / hi200 - 1) * 100,
    bigAgo: e - lastBig,
    sess: x - e,
  });
}
console.log('trades', feat.length, 'median pct', feat.map(f => f.pct).sort((a, b) => a - b)[Math.floor(feat.length / 2)].toFixed(1));
const keys = ['m60', 'm20', 'volx', 'atr', 'fromHigh', 'adv20', 'px', 'bigAgo'];
for (const k of keys) {
  const s = feat.slice().sort((a, b) => a[k] - b[k]);
  const Q = 5, per = Math.floor(s.length / Q);
  const out = [];
  for (let i = 0; i < Q; i++) {
    const seg = s.slice(i * per, i === Q - 1 ? s.length : (i + 1) * per);
    const p = seg.map(x => x.pct).sort((a, b) => a - b);
    out.push({ med: +p[Math.floor(p.length / 2)].toFixed(1), mean: +(p.reduce((a, b) => a + b, 0) / p.length).toFixed(1), win: +(100 * p.filter(v => v > 0).length / p.length).toFixed(0), big: +(100 * p.filter(v => v > 100).length / p.length).toFixed(1), lo: +seg[0][k].toFixed(2), hi: +seg[seg.length - 1][k].toFixed(2) });
  }
  console.log('\n' + k);
  for (const o of out) console.log(`  ${String(o.lo).padStart(8)}..${String(o.hi).padStart(9)}  med ${String(o.med).padStart(6)}  mean ${String(o.mean).padStart(7)}  win% ${String(o.win).padStart(3)}  >100% ${String(o.big).padStart(4)}`);
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/winners.json', JSON.stringify(feat));
