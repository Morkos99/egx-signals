// run_one.mjs - run ONE strategy through the engine.
// Usage: node run_one.mjs --entry key1[,key2,...] --exit key1[,key2] [--rule all|any]
// Entry: buy at the close of the bar AFTER the first bar where ALL entry keys are long (state==1); price close*(1+0.005).
// Exit : sell at the close of the bar AFTER the exit signal; price close*(1-0.005). rule all = every exit key must be flat; any = one is enough.
// Engine: 10 slots, position = equity/10, cash-limited, reinvest, zero fees (see measure.mjs header).
import fs from 'fs';
import path from 'path';
import { loadUniverse, simulate, metrics } from './measure.mjs';
const DIR = import.meta.dirname;
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const entry = arg('--entry', 'rf').split(','), exit = arg('--exit', 'robz,smsg').split(','), rule = arg('--rule', 'all');
const ctx = await loadUniverse();
const stocks = ctx.stocks, G = ctx.G;
const S = {};
for (const k of [...entry, ...exit]) {
  const buf = fs.readFileSync(path.join(DIR, 'state_cache', k + '.bin'));
  let off = 0; const arr = [];
  for (const st of stocks) { arr.push(new Int8Array(buf.buffer, buf.byteOffset + off, st.n)); off += st.n; }
  S[k] = arr;
}
const g0 = ctx.cal.findIndex(d => +d.slice(0, 4) >= 2017), g1 = G - 1;
const need = rule === 'all' ? exit.length : 1;
const trades = [];
for (let si = 0; si < stocks.length; si++) {
  const st = stocks[si]; let prev = 0; const i0 = Math.max(1, st.i0);
  for (let i = i0 - 1; i < st.n - 2; i++) {
    let c = 0; for (const k of entry) if (S[k][si][i] === 1) c++;
    const cur = c >= entry.length ? 1 : 0;
    if (i >= i0 && cur === 1 && prev !== 1) {
      const e = i + 1; if (!st.bad[e]) {
        let sx = -1;
        for (let j = e; j < st.n; j++) { let fl = 0; for (const k of exit) if (S[k][si][j] !== 1) fl++; if (fl >= need) { sx = j; break; } }
        const x = sx < 0 || sx + 1 >= st.n ? st.n - 1 : sx + 1;
        const gE = ctx.gIdx[si][e];
        if (!st.bad[x] && gE >= g0 && gE <= g1) trades.push({ si, e, x, open: x >= st.n - 1 });
      }
    }
    prev = cur;
  }
}
const sim = simulate(ctx, trades, {});
const m = metrics(ctx, sim, [2017, 2026]);
console.log(JSON.stringify({ entry, exit, rule, trades: m.trades, compound_pct: +m.cum.toFixed(1), cagr_pct: +m.geo.toFixed(2), max_dd_pct: +m.dd.toFixed(1), win_pct: +m.winRate.toFixed(1), final_capital: +m.lastEquity.toFixed(2) }));
