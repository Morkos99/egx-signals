import fs from 'fs';
import { loadUniverse, tradesFor } from './measure.mjs';

const G = {
  G01: 'dcmid+emax_50_200+radarS+rtx', G02: 'blackflag+dcmid+radarT+rtx',
  G03: 'dcmid+obvfc+rtx+volob', G04: 'bayes_int+smctl+trendmagic',
  G05: 'btm+scalp', G06: 'ema73050200+rtx+smctl+trendmagic',
  G07: 'ats+pac+volob', G08: 'apex+smctl+trendmagic',
  G09: 'ats+frama+obvfc', G10: 'ats+bayes_int+blackflag+frama', G11: 'lnl+mso',
};
const ctx = await loadUniverse();
for (const st of ctx.stocks) {
  const bad = new Uint8Array(st.n);
  for (let i = 0; i < st.n; i++) { const b = st.bars[i]; if (b[5] === 0 && b[1] === b[2] && b[2] === b[3] && b[3] === b[4]) bad[i] = 1; }
  st.bad = bad;
}
const med = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const rows = [];
for (const [g, str] of Object.entries(G)) {
  const keys = str.split('+');
  for (const [label, opt] of [['official', { variant: 16, trailPct: 0.25 }], ['keys_only', { sigExit: true }]]) {
    const tr = tradesFor(ctx, { keys, exitKeys: keys, limitUp: 0.195, ...opt });
    const d = tr.map(t => Math.round((Date.parse(ctx.cal[t.x]) - Date.parse(ctx.cal[t.e + 1])) / 86400000)).filter(x => x >= 0);
    rows.push({ group: g, rule: label, n: d.length, medianDays: med(d) });
  }
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/inst5/medianhold.csv',
  'group,rule,trades,medianDays\n' + rows.map(r => `${r.group},${r.rule},${r.n},${r.medianDays}`).join('\n') + '\n');
for (const r of rows) console.log(r.group.padEnd(4), r.rule.padEnd(12), String(r.n).padStart(5), 'median', r.medianDays);
