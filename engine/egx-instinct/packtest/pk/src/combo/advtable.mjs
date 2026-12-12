import fs from 'fs';
import { loadUniverse } from './measure.mjs';
const ctx=await loadUniverse({floorPrior:true, floorEgp:0});
const rows=ctx.stocks.map(s=>({t:s.t,adv:s.adv})).sort((a,b)=>a.t.localeCompare(b.t));
const lines=rows.map(r=>`${r.t},${Number.isFinite(r.adv)?Math.round(r.adv):'unknown'}`);
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/inst5/adv_prior_250k.txt',lines.join('\n'));
console.log('rows',lines.length); console.log(lines.slice(0,5).join('\n'));
const inc=rows.filter(r=>r.t==='ADPC'||r.t==='AREH'||r.t==='MILS');
console.log(inc.map(r=>`${r.t}: ${Number.isFinite(r.adv)?Math.round(r.adv):'unknown'}`).join(' | '));
