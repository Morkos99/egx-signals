import fs from 'fs';
import { loadUniverse } from './measure.mjs';
// 1) G11 key-only trade dates 2019-2021 (from the CSV written by g11diff.mjs)
const rows=fs.readFileSync('/mnt/archil/buffy/work/egx-instinct/inst5/g11_2019_2021_dates.csv','utf8').trim().split('\n').slice(1);
const ko=rows.map(r=>r.split(',')).filter(p=>p[0]==='signal_only');
const lines=ko.map(p=>`${p[2]} , ${p[3]}`).join('\n');
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/inst5/g11_dates_plain.txt',lines);
console.log('G11 key-only trades:',ko.length);
// 2) our 156 tickers at the 250k prior-only floor
const ctx=await loadUniverse({floorPrior:true, floorEgp:250000});
const t=ctx.stocks.map(s=>s.t).sort();
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/inst5/names250k.txt',t.join(', '));
console.log('names at 250k:',t.length);
console.log(t.join(', '));
