// btm: قاع — RSI منخفض مع إغلاق صاعد عن الجلسة السابقة.
import { rsiSeries } from './lib.mjs';

export const defaults = { rsi: 14, maxRsi: 45 };
export const primary = 'maxRsi';

export function compute(s, p) {
  const rsi = rsiSeries(s.adjClose, Math.max(2, Math.min(p.rsi, s.length - 1)));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const rising = i > 0 && s.adjClose[i] > s.adjClose[i - 1];
    out[i] = rising && Number.isFinite(rsi[i]) && rsi[i] < p.maxRsi ? 1 : 0;
  }
  return out;
}
