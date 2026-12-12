import fs from 'fs';
import { loadUniverse, getState } from './measure.mjs';
const ctx = await loadUniverse({ floor: false });
const st = ctx.stocks.find(s => s.t === 'HRHO');
const si = ctx.stocks.indexOf(st);
for (const k of ['apex','smctl','trendmagic']) {
  const arr = getState(ctx, k);
  const d = {};
  for (const day of ['2026-12-06','2026-12-07','2026-12-08','2026-12-09']) {
    const i = st.date.indexOf(day);
    d[day] = i >= 0 ? arr[si][i] : 'no bar';
  }
  console.log(k, JSON.stringify(d));
}
