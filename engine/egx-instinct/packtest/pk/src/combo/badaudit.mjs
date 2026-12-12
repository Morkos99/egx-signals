import fs from 'fs';
import { loadUniverse, getState } from './measure.mjs';
const ctx = await loadUniverse({ floor: false });
for (const st of ctx.stocks) {
  const bad = new Uint8Array(st.n);
  for (let i = 0; i < st.n; i++) { const b = st.bars[i]; if (b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4]) bad[i]=1; }
  st.bad = bad;
}
const COMBOS = ['bayes_int+smctl+trendmagic','ats+pac+volob','apex+smctl+trendmagic','ats+frama+obvfc','btm+scalp','arrsi+blackflag+cdst+cts+mso+scalp+scm+utlr+zlema+zlts','ats+bayes_int+blackflag+frama','ema73050200+rtx+smctl+trendmagic','blackflag+dcmid+radarT+rtx','dcmid+emax_50_200+radarS+rtx','dcmid+obvfc+rtx+volob'];
const out = [];
let totWin = 0, totBad = 0;
for (const c of COMBOS) {
  const keys = c.split('+');
  const S = keys.map(k => getState(ctx, k));
  let win = 0, bd = 0;
  for (let si = 0; si < ctx.stocks.length; si++) {
    const st = ctx.stocks[si], n = st.n, bad = st.bad;
    const A = S.map(a => a[si]);
    const nxB = new Int32Array(n).fill(-1);
    const allAt = j => { for (const s of A) if (s[j] !== 1) return 0; return 1; };
    for (let j = n - 1; j >= 0; j--) nxB[j] = allAt(j) !== 1 ? j : (j + 1 < n ? nxB[j + 1] : -1);
    const i0 = Math.max(1, st.i0);
    const start = Math.max(1, i0 - 1);
    let prev = start - 1 >= 0 ? allAt(start - 1) : 0;
    for (let ii = start; ii < n - 2; ii++) {
      const cur = allAt(ii);
      if (cur === 1 && prev !== 1) {
        const e = ii + 1;
        const a = nxB[e];
        let x; let open = false;
        if (a < 0 || a + 1 >= n) { x = n - 1; open = true; } else x = a + 1;
        if (x === n - 1) open = true;
        const dE = st.bars[e][0];
        if (dE >= '2019-01-02' && dE <= '2026-12-09') {
          win++;
          if (bad[e] || bad[x === n-1 ? n-1 : x]) {
            bd++;
            out.push([c, st.t, dE, bad[e] ? 'entry' : 'exit', bad[x] && !open ? 'exitBarFrozen' : '']);
          }
        }
      }
      prev = cur;
    }
  }
  totWin += win; totBad += bd;
  console.log(c, 'inWindow', win, 'badTouched', bd);
}
console.log('TOTAL inWindow', totWin, 'badTouched', totBad);
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/bad_touched_mine.csv', 'combo,ticker,entryDate,side,extra\n' + out.map(r => r.join(',')).join('\n'));
