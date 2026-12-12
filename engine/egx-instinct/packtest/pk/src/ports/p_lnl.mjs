// lnl = "LNL Trend System" (engine key lnl, family trend; engine_map: origin "engine port", no Pine file).
// Port uses the app's surviving implementation, the chart app source: indicators.ts lnl(), type-stripped
// into ind_core.mjs. The app's DEFS entry for this key is ATR% 120 (FOMC) with the weekly HTF line on;
// 120% corresponds to the lnl() call with k1 = 1.2 (and k2 = 1.0 for the second band), which is what
// this port calls. The weekly HTF line is a display overlay in the app, not part of the trend state,
// so it is not in the state (recorded as approximation).
// state = 1 while the LNL trend is bullish, else flat (bearish and neutral both flat).
import { lnl } from './ind_core.mjs';
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const bars = b.map(x => [x[0], x[1], x[2], x[3], x[4], x[5]]);
  const ln = lnl(bars, Q.k1 ?? 1.2, Q.k2 ?? 1.0);
  for (let i = 0; i < n; i++) o[i] = ln[i] === 1 ? 1 : 0;
  return o;
}
