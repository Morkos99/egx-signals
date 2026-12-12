// ichicloud: price above the Ichimoku cloud.
// Rule from the source: ind70/5.txt s523 buy_cond7 = (close > cloud_top); cloud_top = math.max(future_senkou_a,
// future_senkou_b) at s334, future_senkou_a = senkou_a[displacement - 1] and future_senkou_b = senkou_b[displacement - 1]
// at s332-333 with displacement = 26 at s63, senkou_a = math.avg(tenkan, kijun) at s328, senkou_b = middle(52) at s329.
// The cloud is therefore the spans computed 25 bars back, which is the source's own shift, not a convention chosen here.
import { highest, lowest } from './ind_core.mjs';
const mid = (b, n) => {
  const h = highest(b.map(x => x[2]), n), l = lowest(b.map(x => x[3]), n);
  return h.map((x, i) => (Number.isFinite(x) && Number.isFinite(l[i])) ? (x + l[i]) / 2 : NaN);
};
export function state(b) {
  const conv = mid(b, 9), base = mid(b, 26), spanB = mid(b, 52);
  const spanA = conv.map((x, i) => (Number.isFinite(x) && Number.isFinite(base[i])) ? (x + base[i]) / 2 : NaN);
  const SHIFT = 25, o = new Int8Array(b.length);
  for (let i = SHIFT; i < b.length; i++) {
    const a = spanA[i - SHIFT], s = spanB[i - SHIFT];
    if (!Number.isFinite(a) || !Number.isFinite(s)) continue;
    o[i] = b[i][4] > Math.max(a, s) ? 1 : 0;
  }
  return o;
}
