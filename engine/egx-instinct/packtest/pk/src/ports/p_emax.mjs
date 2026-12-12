// p_emax.mjs — the six EMA crosses the owner added at 1:10 PM (DECISIONS #209/#200).
// Rule taken from his own sources, not invented: the morkst/morksys/ultmork buy conditions are
// buy_cond3 = (ma1 > ma2) and buy_cond4 = (ma3 > ma4) (ind70/5.txt s519-520, 7.txt s442-443, 8.txt s380-381),
// i.e. the bullish state is the fast average above the slow one. Same rule here on the close.
export function ema(arr, L) {
  const n = arr.length, out = new Array(n).fill(NaN), k = 2 / (L + 1);
  let prev = NaN;
  for (let i = 0; i < n; i++) {
    const c = arr[i];
    if (!Number.isFinite(c)) { out[i] = prev; continue; }
    prev = Number.isFinite(prev) ? c * k + prev * (1 - k) : c;
    if (i >= L - 1) out[i] = prev;
  }
  return out;
}
export function cross(b, fast, slow) {
  const n = b.length, o = new Int8Array(n);
  const close = b.map(x => x[4]);
  const f = ema(close, fast), s = ema(close, slow);
  for (let i = 0; i < n; i++) o[i] = (!Number.isNaN(f[i]) && !Number.isNaN(s[i]) && f[i] > s[i]) ? 1 : 0;
  return o;
}
