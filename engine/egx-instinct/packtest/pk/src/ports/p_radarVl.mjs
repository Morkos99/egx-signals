// RADAR Volatility lane (item 63: radar60 + 4 lanes as independent pool keys).
// Source: the chart app's radar, the chart app source: radar.ts, type-stripped into radar.mjs.
// The lane score is the app's own series (sT / sS / sM / sVl, 0-100) computed exactly as the app does.
// state uses the radar's own entry/exit levels with hysteresis: long once the lane score reaches the
// entry level (RS.enter, default 60) and flat once it falls to the exit level (RS.exit, default 40).
// Lane threshold 65/35: item 71 (the owner, 6 Dec 2:08 PM) - this lane's winning combo from the
// 36-variant sweep enters the count. Item 69's 60/40 default was the starting point only.
import { radar } from './radar.mjs';
const LANE = 'Vl';
export function state(b, Q = {}) {
  const bars = b.map(x => [x[0], x[1], x[2], x[3], x[4], x[5]]);
  const out = radar(bars, Q.from ?? '2022-01-01');
  const s = LANE === 'T' ? out.sT : LANE === 'S' ? out.sS : LANE === 'M' ? out.sM : out.sVl;
  const EN = Q.enter ?? 65, EX = Q.exit ?? 35;
  const n = bars.length, o = new Int8Array(n);
  let pos = 0;
  for (let i = 0; i < n; i++) { const x = s[i];
    if (!isNaN(x)) { if (pos === 0 && x >= EN) pos = 1; else if (pos === 1 && x <= EX) pos = 0; }
    o[i] = pos; }
  return o;
}
