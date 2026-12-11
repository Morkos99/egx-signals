// mso: تقاطع MACD مع خط الإشارة (الخط فوق الإشارة = 1).
import { adaptiveN, macdSeries } from './lib.mjs';

export const defaults = { fast: 12, slow: 26, signal: 9 };
export const primary = 'fast';

export function compute(s, p) {
  const slow = Math.max(3, Math.min(p.slow, adaptiveN(s.length, p.slow) + 2));
  const fast = Math.max(2, Math.min(p.fast, slow - 1));
  const mac = macdSeries(s.adjClose, fast, slow, p.signal);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    out[i] = Number.isFinite(mac.line[i]) && Number.isFinite(mac.signal[i]) && mac.line[i] > mac.signal[i] ? 1 : 0;
  }
  return out;
}
