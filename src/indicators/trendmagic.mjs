// trendmagic: ترتيب المتوسطات الأسية 10 > 20 > 50.
import { emaAdaptive } from './lib.mjs';

export const defaults = { fast: 10, mid: 20, slow: 50 };
export const primary = 'mid';

export function compute(s, p) {
  const a = emaAdaptive(s.adjClose, p.fast);
  const b = emaAdaptive(s.adjClose, p.mid);
  const c = emaAdaptive(s.adjClose, Math.max(p.slow, p.mid + 1));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    out[i] = Number.isFinite(a[i]) && Number.isFinite(b[i]) && Number.isFinite(c[i]) && a[i] > b[i] && b[i] > c[i] ? 1 : 0;
  }
  return out;
}
