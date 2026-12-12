import fs from 'fs';
import { loadUniverse, tradesFor, simulate } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const keys=['lnl','mso'];
const rows=[['variant','ticker','entry_date','exit_date','entry_px','exit_px']];
for(const v of [{n:'signal_only',o:{variant:7}},{n:'official_signal_or_trail25',o:{variant:12,trailIdx:5}}]){
  const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,...v.o});
  const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});
  const sel=sim.closed.filter(p=>p.entryDate>='2019-01-01'&&p.entryDate<='2021-12-31');
  console.log(v.n,'trades 2019-2021:',sel.length);
  for(const p of sel) rows.push([v.n,p.ticker,p.entryDate,ctx.cal[p.exitG]||'',p.entryPx.toFixed(3),p.exitPx.toFixed(3)]);
}
fs.writeFileSync('/mnt/archil/buffy/work/egx-instinct/inst5/g11_2019_2021_dates.csv',rows.map(r=>r.join(',')).join('\n'));
console.log('written',rows.length-1,'rows');
