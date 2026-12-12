// #10 The Triple Strategy (AlgoAlpha ZLEMA + ChartPrime ZLMA + KAMA Clarity) - majority vote, >=2 of 3.
// Uses this file's own defaults: AA length 50 / mult 1.1 (not 70/1.2), CP length 15, KAMA 45/14/1.5 gauss(4,2).
// APPROXIMATION: the 5-bar "fresh signal window" is not modelled; the state is the standing majority.
import { state as aa } from './p_zlts.mjs';
import { state as km } from './p_kama.mjs';
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const s1 = aa(b, { len: Q.aaLen ?? 50, mult: Q.aaMult ?? 1.1 });
  const s3 = km(b, {});
  const c = b.map(x => x[4]), L = Q.cpLen ?? 15, k = 2 / (L + 1);
  const ema = new Array(n).fill(NaN);
  { let e = NaN; for (let i = 0; i < n; i++) { e = isNaN(e) ? c[i] : c[i] * k + e * (1 - k); ema[i] = e; } }
  const z = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) { if (isNaN(ema[i])) continue; const adj = c[i] + (c[i] - ema[i]); z[i] = isNaN(z[i - 1]) ? adj : adj * k + z[i - 1] * (1 - k); }
  let t2 = 0;
  for (let i = 0; i < n; i++) {
    if (i >= 1 && !isNaN(z[i]) && !isNaN(ema[i]) && !isNaN(z[i - 1]) && !isNaN(ema[i - 1])) {
      if (z[i - 1] <= ema[i - 1] && z[i] > ema[i]) t2 = 1;
      if (z[i - 1] >= ema[i - 1] && z[i] < ema[i]) t2 = -1;
    }
    const votes = (s1[i] === 1 ? 1 : 0) + (t2 === 1 ? 1 : 0) + (s3[i] === 1 ? 1 : 0);
    o[i] = votes >= 2 ? 1 : 0;
  }
  return o;
}
