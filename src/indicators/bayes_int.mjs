// bayes_int: نطاق بايزي بسيط — الإغلاق فوق المتوسط بمسافة z انحراف معياري.
import { meanAt, sdAt } from './lib.mjs';

export const defaults = { n: 20, z: 0 };
export const primary = 'z';

export function compute(s, p) {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const n = Math.max(3, Math.min(p.n, i + 1));
    const m = meanAt(s.adjClose, n, i);
    const sd = sdAt(s.adjClose, n, i);
    if (!Number.isFinite(m)) continue;
    const band = m + (Number.isFinite(sd) ? p.z * sd : 0);
    out[i] = s.adjClose[i] > band ? 1 : 0;
  }
  return out;
}
