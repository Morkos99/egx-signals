// #62 CTS V3 - verified leg-by-leg identical composite to the CTS V4 port (p_cts.mjs) in Scalping mode:
// same 8 legs (15M/1H ST, FastEMA, RSI, Stoch, W%R incl. identical-branch quirk, MFI, Volume) and weights.
// V3 defaults: entry Conservative 35, strong cap 40, exit -15, chop ADX 25, vol mult 2.0, highVol x1.5.
// Intraday ST legs approximated on daily bars as in the V4 port.
import { state as cts } from './p_cts.mjs';
export function state(bars, params) {
  return cts(bars, Object.assign({ en: 35, xo: -15, chop: 25, vm: 1.5, cap: 40 }, params || {}));
}
