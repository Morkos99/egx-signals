// radarS: زخم قصير — فوق متوسط 20 مع عائد موجب.
import { emaAdaptive, rocAt } from './lib.mjs';

export const defaults = { n: 20, roc: 10 };
export const primary = 'roc';

export function compute(s, p) {
  const m = emaAdaptive(s.adjClose, p.n);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const r = rocAt(s.adjClose, p.roc, i);
    out[i] = Number.isFinite(m[i]) && Number.isFinite(r) && s.adjClose[i] > m[i] && r > 0 ? 1 : 0;
  }
  return out;
}
