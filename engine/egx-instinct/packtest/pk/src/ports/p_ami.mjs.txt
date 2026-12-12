// ami = ABSOLUTE MOMENTUM INTENSITY V1.2 [ALifeToMake] - src/pine_sources/AMI__...txt (Pine v5, MPL 2.0).
// Rule approved by the owner 6 Dec 2026 (DECISIONS item 77): entry when momentumVal crosses above
// rma(momentumVal,5), exit when it crosses below. No neutral state exists in the source: momentumVal is
// always either above or below the 5-rma. The third background colour ("decreasing momentum") is a colour
// of the display, not a state, so it is not used here.
// Raw output: momentum = (volume/sma(volume,100)+1) * (body/sma(body,100)+1), body = |close-open|;
// oriented momentum is negated on a red bar (open >= close); momentumVal is its running sum.
export function state(b, Q = {}) {
  const n = b.length, o = new Int8Array(n), C = Q.contrast ?? 100, ML = Q.ma ?? 5;
  const vol = b.map(x => x[5]), body = b.map(x => Math.abs(x[4] - x[1])), up = b.map(x => x[1] < x[4]);
  const sma = (x, l) => { const out = new Array(x.length).fill(NaN); let s = 0;
    for (let i = 0; i < x.length; i++) { s += x[i]; if (i >= l) s -= x[i - l]; if (i >= l - 1) out[i] = s / l; } return out; };
  const vMA = sma(vol, C), bMA = sma(body, C);
  const mv = new Array(n).fill(NaN);
  { let prev = NaN;
    for (let i = 0; i < n; i++) {
      if (!isFinite(vMA[i]) || !isFinite(bMA[i]) || vMA[i] <= 0 || bMA[i] <= 0) { mv[i] = NaN; continue; }
      const momentum = (vol[i] / vMA[i] + 1) * (body[i] / bMA[i] + 1);
      const oriented = up[i] ? momentum : -momentum;
      prev = (isFinite(prev) && prev !== 0) ? prev + oriented : oriented;
      mv[i] = prev;
    } }
  const rma = (x, l) => { const out = new Array(x.length).fill(NaN); let prev = NaN, sum = 0, cnt = 0;
    for (let i = 0; i < x.length; i++) {
      if (!isFinite(x[i])) { out[i] = NaN; continue; }
      if (!isFinite(prev)) { sum += x[i]; cnt++; if (cnt === l) { prev = sum / l; out[i] = prev; } }
      else { prev = (prev * (l - 1) + x[i]) / l; out[i] = prev; }
    } return out; };
  const ma = rma(mv, ML);
  let pos = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0 && isFinite(mv[i]) && isFinite(ma[i]) && isFinite(mv[i - 1]) && isFinite(ma[i - 1])) {
      if (mv[i] > ma[i] && mv[i - 1] <= ma[i - 1]) pos = 1;
      else if (mv[i] < ma[i] && mv[i - 1] >= ma[i - 1]) pos = 0;
    }
    o[i] = pos;
  }
  return o;
}
