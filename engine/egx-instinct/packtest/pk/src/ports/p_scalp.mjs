// #34 Scalping PullBack Tool R1.1 (JustUncleL): HA candles, PAC EMA34 channel, EMA89/200 trend.
// State = its TradeDirection machine: buy on pullback cross up through pacU within 3 bars of being under pacC
// while trend up; flat when haClose crosses pacC. Long-only.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n);
  const FAST = Q.fast ?? 89, MED = Q.med ?? 200, PAC = Q.pac ?? 34, LOOK = Q.lookback ?? 3;
  const c = b.map(x => x[4]), h = b.map(x => x[2]), l = b.map(x => x[3]), op = b.map(x => x[1]);
  const haC = c.map((x, i) => (op[i] + h[i] + l[i] + x) / 4);
  const haO = new Float64Array(n); haO[0] = (op[0] + c[0]) / 2;
  for (let i = 1; i < n; i++) haO[i] = (haO[i - 1] + haC[i - 1]) / 2;
  const haH = h.map((x, i) => Math.max(x, haO[i], haC[i]));
  const haL = l.map((x, i) => Math.min(x, haO[i], haC[i]));
  const ema = (src, L) => { const a = 2 / (L + 1), r = new Float64Array(n); r[0] = src[0]; for (let i = 1; i < n; i++) r[i] = r[i - 1] + a * (src[i] - r[i - 1]); return r; };
  const fE = ema(haC, FAST), mE = ema(haC, MED);
  const pacC = ema(haC, PAC), pacL = ema(haL, PAC), pacU = ema(haH, PAC);
  let td = 0, lastUnder = -9999, lastOver = -9999;
  for (let i = 1; i < n; i++) {
    const trend = fE[i] > mE[i] && pacL[i] > mE[i] ? 1 : fE[i] < mE[i] && pacU[i] < mE[i] ? -1 : 0;
    if (haC[i] < pacC[i]) lastUnder = i;
    if (haC[i] > pacC[i]) lastOver = i;
    const pacExitU = haO[i] < pacU[i] && haC[i] > pacU[i] && (i - lastUnder) <= LOOK;
    const pacExitL = haO[i] > pacL[i] && haC[i] < pacL[i] && (i - lastOver) <= LOOK;
    if (td === 1 && haC[i] < pacC[i]) td = 0;
    else if (td === -1 && haC[i] > pacC[i]) td = 0;
    else if (td === 0 && trend === 1 && pacExitU) td = 1;
    else if (td === 0 && trend === -1 && pacExitL) td = -1;
    o[i] = td === 1 ? 1 : 0;
  }
  return o;
}
