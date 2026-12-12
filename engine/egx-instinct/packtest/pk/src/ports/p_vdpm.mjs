// #3 Volume Delta Pivot Matrix [BigBeluga] - port of the level-break logic (delta labels are display-only).
// pivots lbars=rbars=5 -> resistance (pivot high) / support (pivot low) levels;
// a close through a level flips the state and removes that level.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), L = Q.len ?? 5;
  const h = b.map(x => x[2]), l = b.map(x => x[3]), c = b.map(x => x[4]);
  const levels = [];
  let trend = 0;
  for (let i = 0; i < n; i++) {
    const j = i - L;
    if (j - L >= 0) {
      let isH = true, isL = true;
      for (let k = j - L; k <= j + L; k++) { if (h[k] > h[j]) isH = false; if (l[k] < l[j]) isL = false; }
      if (isH) levels.push({ lvl: h[j], supp: false });
      if (isL) levels.push({ lvl: l[j], supp: true });
    }
    for (let k = levels.length - 1; k >= 0; k--) {
      const lv = levels[k];
      if (lv.supp && c[i] <= lv.lvl) { trend = 0; levels.splice(k, 1); }
      else if (!lv.supp && c[i] >= lv.lvl) { trend = 1; levels.splice(k, 1); }
    }
    o[i] = trend;
  }
  return o;
}
