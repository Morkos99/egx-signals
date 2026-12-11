// lnl: خط/خط — الإغلاق فوق الحد السفلي لقناة الانحدار الخطي بعرض k انحراف.
import { linregAt } from './lib.mjs';

export const defaults = { n: 30, k: 1 };
export const primary = 'k';

export function compute(s, p) {
  const out = new Uint8Array(s.length);
  const n = Math.max(3, Math.min(p.n, s.length));
  for (let i = 0; i < s.length; i++) {
    const r = linregAt(s.adjClose, Math.min(n, i + 1), i);
    if (!Number.isFinite(r.value)) continue;
    const band = r.value - p.k * (Number.isFinite(r.sd) ? r.sd : 0);
    out[i] = s.adjClose[i] > band ? 1 : 0;
  }
  return out;
}
