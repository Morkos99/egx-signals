// rtx: اتجاه + تأكيد زخم (RSI فوق 50 و MACD موجب).
import { emaAdaptive, macdSeries, rsiSeries } from './lib.mjs';

export const defaults = { n: 20, rsi: 14 };
export const primary = 'n';

export function compute(s, p) {
  const m = emaAdaptive(s.adjClose, p.n);
  const rsi = rsiSeries(s.adjClose, Math.max(2, Math.min(p.rsi, s.length - 1)));
  const mac = macdSeries(s.adjClose, 12, Math.max(13, Math.min(26, s.length - 1)), 9);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const okTrend = Number.isFinite(m[i]) && s.adjClose[i] > m[i];
    const okRsi = Number.isFinite(rsi[i]) && rsi[i] > 50;
    const okMacd = Number.isFinite(mac.line[i]) && Number.isFinite(mac.signal[i]) && mac.line[i] > mac.signal[i];
    out[i] = okTrend && (okRsi || okMacd) ? 1 : 0;
  }
  return out;
}
