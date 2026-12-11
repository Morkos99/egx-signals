// volob: حجم فوق المتوسط بمضاعف k، مع إغلاق صاعد.
import { meanAt } from './lib.mjs';

export const defaults = { n: 20, k: 1.5 };
export const primary = 'k';

export function compute(s, p) {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const avg = meanAt(s.volume, Math.max(2, Math.min(p.n, i + 1)), i);
    const rising = i > 0 && s.adjClose[i] >= s.adjClose[i - 1];
    out[i] = Number.isFinite(avg) && avg > 0 && s.volume[i] >= p.k * avg && rising ? 1 : 0;
  }
  return out;
}
