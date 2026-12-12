// #67 Madrid Trend Squeeze - APPROXIMATION: the study plots distance-from-EMA candles only, no signal.
// state = long while close >= EMA(34) (closema >= 0), flat below.
// APPROXIMATION - CONFIRMED by the owner, decision item 65 (6 Dec 2026): the study has no signal; this rule is inferred.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), L = Q.len ?? 34;
  const k = 2 / (L + 1); let e = NaN;
  for (let i = 0; i < n; i++) {
    const c = b[i][4];
    e = isNaN(e) ? c : c * k + e * (1 - k);
    o[i] = c >= e ? 1 : 0;
  }
  return o;
}
