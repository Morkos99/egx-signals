// ats: وقف تتبعي وسط تقلب — الإغلاق فوق أعلى سعر ناقص k*ATR.
import { atrSeries, highestAt } from './lib.mjs';

export const defaults = { n: 20, k: 2.5 };
export const primary = 'k';

export function compute(s, p) {
  const atr = atrSeries(s.highAdj, s.lowAdj, s.adjClose, Math.max(2, Math.min(p.n, s.length - 2)));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const hi = highestAt(s.highAdj, Math.max(2, Math.min(p.n, i + 1)), i);
    if (!Number.isFinite(atr[i]) || !Number.isFinite(hi)) continue;
    out[i] = s.adjClose[i] >= hi - p.k * atr[i] ? 1 : 0;
  }
  return out;
}
