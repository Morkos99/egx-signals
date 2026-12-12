// ichitenkan: Tenkan-sen above Kijun-sen.
// Rule from the source: ind70/5.txt s521 buy_cond5 = (tenkan > kijun); tenkan = middle(9) and kijun = middle(26)
// at s326-327, and middle(len) = math.avg(ta.lowest(len), ta.highest(len)) at s325 (Pine's ta.lowest/ta.highest
// default to low/high). Same condition in 7.txt/8.txt (same block), and 63.txt s504 states it as the first
// clause of ichimokuBull (conversionLine > baseLine).
import { highest, lowest } from './ind_core.mjs';
const mid = (b, n) => {
  const h = highest(b.map(x => x[2]), n), l = lowest(b.map(x => x[3]), n);
  return h.map((x, i) => (Number.isFinite(x) && Number.isFinite(l[i])) ? (x + l[i]) / 2 : NaN);
};
export function state(b) {
  const conv = mid(b, 9), base = mid(b, 26), o = new Int8Array(b.length);
  for (let i = 0; i < b.length; i++) o[i] = (Number.isFinite(conv[i]) && Number.isFinite(base[i]) && conv[i] > base[i]) ? 1 : 0;
  return o;
}
