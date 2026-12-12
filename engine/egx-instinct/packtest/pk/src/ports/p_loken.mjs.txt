// #68 LOKEN BULLISH MCDX v2.2: long on Bullish signal (ankh), flat on Bearish signal.
export function state(b) {
  const n = b.length, o = new Int8Array(n);
  const c = b.map(x => x[4]);
  const rma = (src, L) => { const r = new Float64Array(n); let a = NaN; for (let i = 0; i < n; i++) { a = isNaN(a) ? src[i] : (a * (L - 1) + src[i]) / L; r[i] = a; } return r; };
  const ema = (src, L) => { const a = 2 / (L + 1), r = new Float64Array(n); r[0] = src[0]; for (let i = 1; i < n; i++) r[i] = r[i - 1] + a * (src[i] - r[i - 1]); return r; };
  const sma = (src, L) => { const r = new Float64Array(n); let s = 0; for (let i = 0; i < n; i++) { s += src[i] - (i >= L ? src[i - L] : 0); r[i] = s / Math.min(i + 1, L); } return r; };
  const rsiW = (src, L) => { const r = new Float64Array(n); let ag = 0, al = 0; for (let i = 1; i < n; i++) { const d = src[i] - src[i - 1], g = d > 0 ? d : 0, lo = d < 0 ? -d : 0; if (i <= L) { ag += g / L; al += lo / L; r[i] = i === L ? (al === 0 ? 100 : 100 - 100 / (1 + ag / al)) : 50; } else { ag = (ag * (L - 1) + g) / L; al = (al * (L - 1) + lo) / L; r[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al); } } r[0] = 50; return r; };
  const clamp = (x) => Math.min(20, Math.max(0, x));
  const bank = rsiW(c, 50).map(x => clamp(1.5 * (x - 50)));
  const hot = rsiW(c, 40).map(x => clamp(0.7 * (x - 30)));
  const hotma2 = rma(hot, 2), hotma7 = rma(hot, 7), hotma31 = rma(hot, 31);
  const bankma2 = sma(bank, 2), bankma7 = ema(bank, 7), bankma31 = ema(bank, 31);
  const hotm = hotma2.map((x, i) => (x * 34 + hotma7[i] * 33 + hotma31[i] * 33) / 100);
  const hotma = ema(hotm, 2);
  const bankma = bankma2.map((x, i) => (x * 70 + bankma7[i] * 20 + bankma31[i] * 10) / 100);
  const hotsignal = rma(hotma, 2), banksignal = rma(bankma, 4);
  let cur = 0;
  for (let i = 1; i < n; i++) {
    const xo = bank[i - 1] <= 8.5 && bank[i] > 8.5;
    const xu = bank[i - 1] >= 8.5 && bank[i] < 8.5;
    const bull = xo && hot[i] > 17 && bankma[i] > banksignal[i] && hotma[i] > hotsignal[i]
      && (i >= 2 ? bank[i - 2] < 6 : false) && (i >= 5 ? bank[i - 5] < 5 : false) && (i >= 24 ? bank[i - 24] < 12 : false);
    const bear = xu && hot[i] < 18 && bankma[i] < banksignal[i] && hotma[i] < hotsignal[i] && bank[i] < 5;
    if (bull) cur = 1; else if (bear) cur = 0;
    o[i] = cur;
  }
  return o;
}
