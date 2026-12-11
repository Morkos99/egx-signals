// pac: قناة حركة السعر — فوق المتوسط السريع والسريع فوق البطيء.
import { meanAt } from './lib.mjs';

export const defaults = { fast: 10, slow: 30 };
export const primary = 'fast';

export function compute(s, p) {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const nf = Math.max(2, Math.min(p.fast, i + 1));
    const ns = Math.max(3, Math.min(p.slow, i + 1));
    const f = meanAt(s.adjClose, nf, i);
    const sl = meanAt(s.adjClose, ns, i);
    out[i] = Number.isFinite(f) && Number.isFinite(sl) && s.adjClose[i] > f && f > sl ? 1 : 0;
  }
  return out;
}
