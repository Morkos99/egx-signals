// scalp: سكالب سريع — فوق متوسط 5 وقمة أعلى من قمة سابقة.
import { emaAdaptive, highestAt } from './lib.mjs';

export const defaults = { fast: 5, lookback: 5 };
export const primary = 'fast';

export function compute(s, p) {
  const m = emaAdaptive(s.adjClose, p.fast);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const prevHigh = i > 0 ? highestAt(s.highAdj, Math.max(1, p.lookback), i - 1) : NaN;
    out[i] = Number.isFinite(m[i]) && Number.isFinite(prevHigh) && s.adjClose[i] > m[i] && s.highAdj[i] > prevHigh ? 1 : 0;
  }
  return out;
}
