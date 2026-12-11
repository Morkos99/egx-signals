// smctl: تحكم اتجاه صغير — فوق المتوسط السريع والسريع فوق البطيء.
import { emaAdaptive } from './lib.mjs';

export const defaults = { fast: 20, slow: 60 };
export const primary = 'fast';

export function compute(s, p) {
  const f = emaAdaptive(s.adjClose, p.fast);
  const sl = emaAdaptive(s.adjClose, Math.max(p.slow, p.fast + 1));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    out[i] = Number.isFinite(f[i]) && Number.isFinite(sl[i]) && s.adjClose[i] > f[i] && f[i] > sl[i] ? 1 : 0;
  }
  return out;
}
