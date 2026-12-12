// #28 15 Customizable Moving Averages - APPROXIMATION: a plain MA set with no signal.
// state = the 5 enabled MAs (SMA 10/20/30/50/100, the file's defaults) stacked in rising order.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const lens = Q.lens ?? [10, 20, 30, 50, 100];
  const c = b.map(x => x[4]);
  const sma = (L) => { const r = new Array(n).fill(NaN); let s = 0;
    for (let i = 0; i < n; i++) { s += c[i]; if (i >= L) s -= c[i - L]; if (i >= L - 1) r[i] = s / L; } return r; };
  const mas = lens.map(sma);
  for (let i = 0; i < n; i++) {
    let up = true;
    for (let k = 0; k < mas.length; k++) if (isNaN(mas[k][i])) up = false;
    if (up) for (let k = 1; k < mas.length; k++) if (!(mas[k - 1][i] > mas[k][i])) up = false;
    o[i] = up ? 1 : 0;
  }
  return o;
}
