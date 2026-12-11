// ema73050200: هرم المتوسطات 7 > 30 > 50 مع تأكيد المتوسط الطويل.
import { emaAdaptive } from './lib.mjs';

export const defaults = { e7: 7, e30: 30, e50: 50, e200: 200 };
export const primary = 'e7';

export function compute(s, p) {
  const a = emaAdaptive(s.adjClose, p.e7);
  const b = emaAdaptive(s.adjClose, p.e30);
  const c = emaAdaptive(s.adjClose, p.e50);
  const d = emaAdaptive(s.adjClose, p.e200);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const ok =
      Number.isFinite(a[i]) &&
      Number.isFinite(b[i]) &&
      Number.isFinite(c[i]) &&
      Number.isFinite(d[i]) &&
      a[i] > b[i] &&
      b[i] > c[i] &&
      s.adjClose[i] > d[i];
    out[i] = ok ? 1 : 0;
  }
  return out;
}
