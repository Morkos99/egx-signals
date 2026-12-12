// review_export.mjs — حزمة المراجعين: سجل صفقات كامل 2017-2026 + منحنى رأس المال اليومي للـ30.
// نفس المحرك ونفس القواعد الرسمية (إعادة استثمار، 10 خانات، المركز = رأس المال ÷ 10، كاش محدود، 0.5% انزلاق).
import fs from 'fs';
import path from 'path';
import { loadUniverse, simulate, metrics, SPEC } from './measure.mjs';
const DIR = import.meta.dirname;
const OUT = path.join(DIR, 'out');
fs.mkdirSync(OUT, { recursive: true });
const ctx = await loadUniverse();
const stocks = ctx.stocks, G = ctx.G, cal = ctx.cal;
const reg = JSON.parse(fs.readFileSync(path.join(DIR, 'registry_95.json'), 'utf8'));
const C = fs.readFileSync(path.join(DIR, 'candidates_30.csv'), 'utf8').replace(/\r/g, '').trim().split('\n').slice(1)
  .map(l => { const p = l.split(','); return { label: p[0], rank: +p[1], entry: p[13].split('+'), exit: p[14].split('+'), rule: p[15], variant: p[16] }; });
const need = [...new Set(C.flatMap(c => c.entry.concat(c.exit)))].sort();
const S = {};
for (const k of need) {
  const buf = fs.readFileSync(path.join(DIR, 'state_cache', k + '.bin'));
  let off = 0; const arr = [];
  for (const st of stocks) { arr.push(new Int8Array(buf.buffer, buf.byteOffset + off, st.n)); off += st.n; }
  S[k] = arr;
}
const g0 = cal.findIndex(d => +d.slice(0, 4) >= 2017);
const g1 = G - 1;
const clip = all => {
  const tr = [];
  for (const t of all) {
    const gE = ctx.gIdx[t.si][t.e]; if (gE < 0 || gE < g0 || gE > g1) continue;
    const gX = ctx.gIdx[t.si][t.x];
    if (gX > g1) { let ni = -1; for (let i = 0; i < stocks[t.si].n; i++) if (ctx.gIdx[t.si][i] <= g1) ni = i; if (ni < 0) continue; tr.push({ si: t.si, e: t.e, x: ni, open: true }); }
    else tr.push({ si: t.si, e: t.e, x: t.x, open: t.open });
  }
  return tr;
};
function entriesAll(c) {
  const A = c.entry.map(x => S[x]); const n = A.length; const out = [];
  for (let si = 0; si < stocks.length; si++) {
    const st = stocks[si], bad = st.bad; const arrs = A.map(a => a[si]);
    let prev = 0; const i0 = Math.max(1, st.i0);
    for (let i = i0 - 1; i < st.n - 2; i++) {
      let cnt = 0; for (let q = 0; q < n; q++) if (arrs[q][i] === 1) cnt++;
      const cur = cnt >= n ? 1 : 0;
      if (i >= i0 && cur === 1 && prev !== 1) { const e = i + 1; if (!bad[e]) out.push({ si, e }); }
      prev = cur;
    }
  }
  return out;
}
function tradesFor(c, ents) {
  const AXS = c.exit.map(x => S[x]); const needX = c.rule === 'all' ? AXS.length : 1;
  const out = [];
  for (const en of ents) {
    const st = stocks[en.si]; const n = st.n;
    let sigX = -1;
    for (let j = en.e; j < n; j++) { let fl = 0; for (let q = 0; q < AXS.length; q++) if (AXS[q][en.si][j] !== 1) fl++; if (fl >= needX) { sigX = j; break; } }
    const x = sigX < 0 || sigX + 1 >= n ? n - 1 : sigX + 1;
    if (st.bad[x]) continue;
    out.push({ si: en.si, e: en.e, x, open: x >= n - 1 });
  }
  return out;
}
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const tcols = ['label', 'trade_no', 'ticker', 'entry_date', 'exit_date', 'hold_days', 'entry_px', 'exit_px', 'shares', 'outlay_egp', 'proceeds_egp', 'pnl_pct', 'pnl_egp', 'open_at_end'];
const tlines = [tcols.join(',')];
const ecols = ['date', ...C.map(c => c.label)];
const elines = [ecols.join(',')];
const eqByLabel = {};
const summary = [];
for (const c of C) {
  const tr = clip(tradesFor(c, entriesAll(c)));
  const sim = simulate(ctx, tr, {});
  const m = metrics(ctx, sim, [2017, 2026]);
  const cl = sim.closed.slice().sort((a, b) => (a.entryG - b.entryG) || (a.ticker < b.ticker ? -1 : 1));
  cl.forEach((t, i) => {
    tlines.push([c.label, i + 1, t.ticker, t.entryDate, t.closeDate, days(t.entryDate, t.closeDate),
      t.entryPx.toFixed(4), t.exitPx.toFixed(4), t.shares.toFixed(4), t.outlay.toFixed(2), t.proceeds.toFixed(2),
      t.pct.toFixed(4), (t.proceeds - t.outlay).toFixed(2), t.open ? 1 : 0].join(','));
  });
  const eq = new Float64Array(G);
  for (let g = 0; g < G; g++) eq[g] = sim.eq[g];
  eqByLabel[c.label] = eq;
  summary.push({ label: c.label, trades: cl.length, compound: +m.cum.toFixed(1), lastEq: +m.lastEquity.toFixed(2) });
}
for (let g = g0; g <= g1; g++) elines.push([cal[g], ...C.map(c => eqByLabel[c.label][g].toFixed(2))].join(','));
fs.writeFileSync(path.join(OUT, 'trades_full.csv'), tlines.join('\n') + '\n');
fs.writeFileSync(path.join(OUT, 'equity_daily.csv'), elines.join('\n') + '\n');
// الكون والتسخين
const ucols = ['ticker', 'bars', 'first_bar', 'last_bar', 'warmup_first_usable_bar', 'warmup_date', 'warmup_bars', 'adv_250_egp', 'ci'];
const ulines = [ucols.join(',')];
for (let si = 0; si < stocks.length; si++) {
  const st = stocks[si];
  ulines.push([st.t, st.n, st.date[0], st.date[st.n - 1], st.date[st.i0], st.date[st.i0], st.i0, Math.round(st.adv), si].join(','));
}
fs.writeFileSync(path.join(OUT, 'universe_168.csv'), ulines.join('\n') + '\n');
fs.writeFileSync(path.join(OUT, 'summary.csv'), ['label,trades,compound_pct,last_equity'].join(',') + '\n' + summary.map(r => [r.label, r.trades, r.compound, r.lastEq].join(',')).join('\n') + '\n');
console.log('trades rows', tlines.length - 1, 'equity rows', elines.length - 1, 'universe rows', ulines.length - 1);
console.log(summary.slice(0, 3).map(r => r.label + ' ' + r.trades + ' ' + r.compound).join(' | '));
