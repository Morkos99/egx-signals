// dcmid: إغلاق معدّل أعلى من منتصف قناة دونشيان.
import { adaptiveN, highestAt, lowestAt } from './lib.mjs';

export const defaults = { n: 20 };
export const primary = 'n';

export function compute(s, p) {
  const n = Math.min(adaptiveN(s.length, p.n), Math.max(2, s.length));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const hi = highestAt(s.highAdj, n, i);
    const lo = lowestAt(s.lowAdj, n, i);
    if (!Number.isFinite(hi) || !Number.isFinite(lo)) continue;
    out[i] = s.adjClose[i] > (hi + lo) / 2 ? 1 : 0;
  }
  return out;
}
