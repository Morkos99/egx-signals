// radar60 = "EGX Radar V4 Modes" (engine key radar60, wired; engine_map_185.csv line 124).
// No Pine source exists for this key: it is the Instinct-built radar that lives in the chart app.
// Port = the app's own code, type-stripped into radar_core.mjs (byte-for-byte the logic of
// the chart app source: radar.ts, generated with node:module stripTypeScriptTypes, no hand rewrite).
// state = the radar's own inTrade series: entry when the enabled pillars pass the entry level
// (RS.enter 60 default, preset 0 = "ALL" logic, liquidity + extension guards), exit on the pillar
// exit level / score collapse, with the app's ATR trailing stop. Defaults are the app's defaults.
import { radar } from './radar.mjs';
export function state(b, Q = {}) {
  const bars = b.map(x => [x[0], x[1], x[2], x[3], x[4], x[5]]);
  const out = radar(bars, Q.from ?? '2022-01-01');
  const n = bars.length, o = new Int8Array(n);
  for (let i = 0; i < n; i++) o[i] = out.inTrade[i] ? 1 : 0;
  return o;
}
export function lanes(b, Q = {}) {
  const bars = b.map(x => [x[0], x[1], x[2], x[3], x[4], x[5]]);
  return radar(bars, Q.from ?? '2022-01-01');
}
