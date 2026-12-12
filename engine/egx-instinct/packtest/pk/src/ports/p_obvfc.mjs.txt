// Order Blocks Volumized [FluxCharts], defaults swing length 10, zone invalidation Wick.
// Bullish OB created when close crosses above the last unbroken swing high; zone spans that swing low to high.
// Invalidation is by wick here (low below the zone bottom), not by close, which is what separates it from the LuxAlgo port.
// State: long while a bullish zone exists and close holds above its bottom.
export function state(b, Q = {}) { const n = b.length, o = new Int8Array(n), L = Q.len ?? 10;
  const ph = new Array(n).fill(NaN), pl = new Array(n).fill(NaN);
  for (let i = L; i < n - L; i++) { let isH = true, isL = true;
    for (let j = i - L; j <= i + L; j++) { if (j === i) continue; if (b[j][2] >= b[i][2]) isH = false; if (b[j][3] <= b[i][3]) isL = false; }
    if (isH) ph[i] = b[i][2]; if (isL) pl[i] = b[i][3]; }
  let lastH = NaN, lastL = NaN, box = null;
  for (let i = 1; i < n; i++) { if (isFinite(ph[i - 1])) lastH = ph[i - 1]; if (isFinite(pl[i - 1])) lastL = pl[i - 1];
    if (isFinite(lastH) && b[i][4] > lastH && (!box || box.top !== lastH)) box = { top: lastH, bot: isFinite(lastL) ? lastL : b[i][3] };
    if (box) { if (b[i][3] < box.bot) box.brk = true;
      if (box.brk && b[i][4] > box.top) box = null; }
    o[i] = box && b[i][4] > box.bot ? 1 : 0; }
  return o; }
