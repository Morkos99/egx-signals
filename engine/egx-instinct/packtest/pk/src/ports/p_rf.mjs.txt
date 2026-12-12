// rf = "Range Filter" (engine key rf, family trend; engine_map: origin "engine port", no Pine file).
// The engine's own source is lost, so the port uses the surviving implementation of the same
// indicator in the chart app: the chart app source: indicators.ts rangeFilter(), type-stripped into
// ind_core.mjs (no hand rewrite). Defaults are the app's DEFS entry for this key: Period 100, Mult 4.
// state = 1 while the filter direction is bullish (rf === 1), else flat. Bearish and neutral are both flat.
import { rangeFilter } from './ind_core.mjs';
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]);
  const r = rangeFilter(c, Q.per ?? 100, Q.mult ?? 4);
  for (let i = 0; i < n; i++) o[i] = r.rf[i] === 1 ? 1 : 0;
  return o;
}
