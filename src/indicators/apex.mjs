// apex: كسر قمة — الإغلاق عند أعلى قمة حديثة (بهامش 1%).
import { highestAt } from './lib.mjs';

export const defaults = { n: 20, tolerancePct: 1 };
export const primary = 'n';

export function compute(s, p) {
  const out = new Uint8Array(s.length);
  const tol = 1 - p.tolerancePct / 100;
  for (let i = 0; i < s.length; i++) {
    const hi = highestAt(s.highAdj, Math.max(2, Math.min(p.n, i + 1)), i);
    out[i] = Number.isFinite(hi) && s.adjClose[i] >= hi * tol ? 1 : 0;
  }
  return out;
}
