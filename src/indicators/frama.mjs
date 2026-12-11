// frama: متوسط متكيف بالبعد الكسري. إغلاق فوقه = 1.
import { adaptiveN, lowestAt, highestAt } from './lib.mjs';

export const defaults = { n: 16 };
export const primary = 'n';

function framaSeries(a, h, l, n) {
  const out = new Array(a.length).fill(NaN);
  for (let i = 2 * n - 1; i < a.length; i++) {
    const hi1 = highestAt(h, n, i - n);
    const lo1 = lowestAt(l, n, i - n);
    const hi2 = highestAt(h, n, i);
    const lo2 = lowestAt(l, n, i);
    const hi = Math.max(hi1, hi2);
    const lo = Math.min(lo1, lo2);
    if (!(hi > 0) || !(lo > 0) || hi <= lo) continue;
    const n1 = (hi1 - lo1) / n;
    const n2 = (hi2 - lo2) / n;
    const n3 = (hi - lo) / (2 * n);
    const d = (Math.log(n1 + n2) - Math.log(n3)) / Math.log(2);
    const w = Math.max(0.01, Math.min(1, Math.log(2 / (d + 1)) / Math.log(2)));
    const alpha = Math.exp(-4.6 * (w - 1));
    let prev = a[i - n];
    for (let j = i - n + 1; j <= i; j++) prev = alpha * a[j] + (1 - alpha) * prev;
    out[i] = prev;
  }
  return out;
}

export function compute(s, p) {
  const n = Math.min(adaptiveN(s.length, p.n), Math.max(2, Math.floor(s.length / 2)));
  const f = framaSeries(s.adjClose, s.highAdj, s.lowAdj, n);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    out[i] = Number.isFinite(f[i]) && s.adjClose[i] > f[i] ? 1 : 0;
  }
  return out;
}
