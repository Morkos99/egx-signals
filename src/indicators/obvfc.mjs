// obvfc: قوة الحجم — OBV فوق متوسطه الأسّي (تراكم توزيع/تجميع).
import { emaAdaptive, obvSeries } from './lib.mjs';

export const defaults = { n: 20 };
export const primary = 'n';

export function compute(s, p) {
  const obv = obvSeries(s.adjClose, s.volume);
  const m = emaAdaptive(obv, p.n);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    out[i] = Number.isFinite(m[i]) && obv[i] > m[i] ? 1 : 0;
  }
  return out;
}
