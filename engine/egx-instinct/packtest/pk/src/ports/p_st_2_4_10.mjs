// st_2_4_10: SuperTrend factor 2.4, ATR length 10, on close.
// Rule from the source: pine_saved/Xpert Algo (v4.0) s324 supertrend = supertrend(close, sensitivity, STuner) with
// sensitivity = 2.4 at s44 and STuner = 10 at s45; the function is at s224-239, identical to the Joker copy.
import { supertrendSrc } from './st_core.mjs';
export function state(b) { return supertrendSrc(b, 10, 2.4); }
