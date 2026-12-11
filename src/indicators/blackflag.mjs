// blackflag: استمرار صاعد — فوق متوسطين سريعين.
import { emaAdaptive } from './lib.mjs';

export const defaults = { fast: 10, slow: 30 };
export const primary = 'fast';

export function compute(s, p) {
  const f = emaAdaptive(s.adjClose, p.fast);
  const sl = emaAdaptive(s.adjClose, Math.max(p.slow, p.fast + 1));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    out[i] = Number.isFinite(f[i]) && Number.isFinite(sl[i]) && s.adjClose[i] > f[i] && s.adjClose[i] > sl[i] ? 1 : 0;
  }
  return out;
}
