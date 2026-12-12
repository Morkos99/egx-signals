// st_3_1_25: SuperTrend factor 3.1, ATR length 25, on close.
// Rule from the source: pine_saved/Joker [LuxAlgo] s332 supertrend = supertrend(close, sensitivity, STuner) with
// sensitivity = 3.1 at s25 and STuner = 25 at s26; the function is at s231-246 (bands anchored on the series passed
// in, which is close here; direction 1 = lower band = uptrend). ports/st_core.mjs implements that code, not Pine's
// hl2-anchored built-in.
import { supertrendSrc } from './st_core.mjs';
export function state(b) { return supertrendSrc(b, 25, 3.1); }
