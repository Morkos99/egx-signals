// FVG OrderBlocks [BigBeluga], defaults filter 0.5%, ATR 200.
// Bullish imbalance: high[2] < low and high[2] < high[1] and low[2] < low and (low-high[2])/low*100 > filter.
// The bullish OB runs from high[2] down to high[2] - ATR200. It is broken when high < that bottom.
// State: long while the newest unbroken bullish OB exists; flat when it breaks.
export function state(b, Q = {}) { const n = b.length, o = new Int8Array(n), F = Q.filter ?? 0.5, AL = Q.atr ?? 200;
  const atr = new Array(n).fill(NaN); let x = NaN;
  for (let i = 0; i < n; i++) { const tr = i ? Math.max(b[i][2] - b[i][3], Math.abs(b[i][2] - b[i - 1][4]), Math.abs(b[i][3] - b[i - 1][4])) : b[i][2] - b[i][3];
    x = i ? (x * (AL - 1) + tr) / AL : tr; atr[i] = x; }
  let box = null;
  for (let i = 3; i < n; i++) { const top = b[i - 2][2], lo = b[i][3], filt = (lo - top) / lo * 100;
    const gap = top < lo && top < b[i - 1][2] && b[i - 2][3] < lo && filt > F;
    if (gap && isFinite(atr[i])) box = { top, bot: top - atr[i] };
    if (box && b[i][2] < box.bot) box = null;
    o[i] = box ? 1 : 0; }
  return o; }
