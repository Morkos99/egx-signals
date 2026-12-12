// bayes_int: Bayesian Trend, bullish when the posterior probability of an up move is above 0.5.
// Rule from the source: ind70/6.txt s159-215 (bt_prior_up / bt_likelihood_up / bt_posterior_up with the na guard
// at s214-215) and s365-366, where the two alerts are ta.crossover / ta.crossunder of bt_posterior_up against 0.5.
// As a state key the direction is posterior_up > 0.5, the same direction the source's own alert fires in; the
// engine turns that state into the trade on the 0->1 change, exactly as it does for rf100_4.
// Settings from the source inputs: source hlc3 (s31), length 60 (s32), gap length 20 (s33), gap 10 (s34).
import { ema, sma } from './ind_core.mjs';
const hlc3 = b => b.map(x => (x[2] + x[3] + x[4]) / 3);
function vwma(src, vol, n) {
  const o = new Array(src.length).fill(NaN);
  for (let i = n - 1; i < src.length; i++) { let sv = 0, sw = 0; for (let k = i - n + 1; k <= i; k++) { sv += src[k] * vol[k]; sw += vol[k]; } o[i] = sw > 0 ? sv / sw : NaN; }
  return o;
}
function dema(src, n) { const e1 = ema(src, n), e2 = ema(e1, n); return src.map((v, i) => (Number.isFinite(e1[i]) && Number.isFinite(e2[i])) ? 2 * e1[i] - e2[i] : NaN); }
// bt_sig(src, gap) at 6.txt s176-189: score 1.0, 0.9 ... 0.1 by how many bars back the source is still at or above
// the moving average, then an EMA(4) of that score. A missing (na) comparison falls through, as it does in Pine.
function btSig(source, ma, gap) {
  const raw = source.map((v, i) => {
    for (let k = 0; k < 10; k++) { const j = i - gap + k; if (j >= 0 && Number.isFinite(ma[j]) && v >= ma[j]) return 1 - 0.1 * k; }
    return 0;
  });
  return ema(raw, 4);
}
export function state(b) {
  const src = hlc3(b), vol = b.map(x => x[5]), L = 60, GAPLEN = 20, GAP = 10;
  const avg4 = (a, c, d, e) => a.map((v, i) => (v + c[i] + d[i] + e[i]) / 4);
  const priorUp = avg4(btSig(src, ema(src, L), GAP), btSig(src, sma(src, L), GAP), btSig(src, dema(src, L), GAP), btSig(src, vwma(src, vol, L), GAP));
  const fast = L - GAPLEN;
  const likUp = avg4(btSig(src, ema(src, fast), GAP), btSig(src, sma(src, fast), GAP), btSig(src, dema(src, fast), GAP), btSig(src, vwma(src, vol, fast), GAP));
  const o = new Int8Array(b.length);
  for (let i = 0; i < b.length; i++) {
    const pu = priorUp[i], lu = likUp[i];
    if (!Number.isFinite(pu) || !Number.isFinite(lu)) { o[i] = 0; continue; }
    const pd = 1 - pu, ld = 1 - lu, den = pu * lu + pd * ld;
    const post = den === 0 ? 0 : pu * lu / den;   // na -> 0, per s214-215
    o[i] = (Number.isFinite(post) && post > 0.5) ? 1 : 0;
  }
  return o;
}
