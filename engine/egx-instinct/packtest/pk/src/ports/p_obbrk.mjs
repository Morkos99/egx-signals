// Order Blocks + Breaker Blocks [LuxAlgo], swing lookback 10, candle body off.
// A bullish OB is created when close crosses above the last unbroken swing high; the zone spans that swing low to high.
// The zone turns into a breaker when min(close,open) drops below its bottom, and is removed when close goes back above its top.
// State: long while a bullish zone exists and close is above its bottom; flat once the zone is gone.
export function state(b, Q = {}) { const n = b.length, o = new Int8Array(n), L = Q.len ?? 10;
  const ph = new Array(n).fill(NaN), pl = new Array(n).fill(NaN);
  for (let i = L; i < n - L; i++) { let isH = true, isL = true;
    for (let j = i - L; j <= i + L; j++) { if (j === i) continue; if (b[j][2] >= b[i][2]) isH = false; if (b[j][3] <= b[i][3]) isL = false; }
    if (isH) ph[i] = b[i][2]; if (isL) pl[i] = b[i][3]; }
  let lastH = NaN, lastL = NaN, box = null;
  for (let i = 1; i < n; i++) { if (isFinite(ph[i - 1])) lastH = ph[i - 1]; if (isFinite(pl[i - 1])) lastL = pl[i - 1];
    if (isFinite(lastH) && b[i][4] > lastH && (!box || box.top !== lastH)) box = { top: lastH, bot: isFinite(lastL) ? lastL : b[i][3] };
    if (box) { if (b[i][4] > box.top && b[i - 1][4] > box.top && box.brk) box = null;
      if (box && Math.min(b[i][4], b[i][1]) < box.bot) box.brk = true; }
    o[i] = box && b[i][4] > box.bot ? 1 : 0; }
  return o; }
