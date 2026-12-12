// Instinct's G11 (ten indicators) run in our engine, on our data and costs.
// Four combinations: their keys + their exit (any key out) + our keys exit / trail25.
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const OUT='/mnt/archil/buffy/work/egx-instinct/inst5';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const W=[[2017,2018],[2019,2023],[2024,2026]];
const score=tr=>W.map(([a,b])=>{const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});const m=metrics(ctx,sim,[a,b]);return {w:`${a}-${String(b).slice(2)}`,cum:+m.cum.toFixed(1),dd:+m.dd.toFixed(1),n:m.trades};});
const THEIRS='arrsi+blackflag+cdst+cts+mso+scalp+scm+utlr+zlema+zlts'.split('+');
const rows=[];
const add=(label,keys,opt)=>{const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,...opt});rows.push({label,res:score(tr)});};
add('theirs G11 / their exit (any key)',THEIRS,{variant:7,rule:'any'});
add('theirs G11 / our exit (all keys)',THEIRS,{variant:7,rule:'all'});
add('theirs G11 / our official (all keys OR trail25)',THEIRS,{variant:16,rule:'all',trailPct:0.25});
add('ours G11 lnl+mso / official',['lnl','mso'],{variant:16,rule:'all',trailPct:0.25});
add('ours G11b lnl0.8+mso / official',['lnl80','mso'],{variant:16,rule:'all',trailPct:0.25});
fs.writeFileSync(`${OUT}/theirs_vs_ours_g11.csv`,'label,'+W.map(([a,b])=>`${a}-${b}_cum,${a}-${b}_dd,${a}-${b}_n`).join(',')+'\n'+rows.map(r=>r.label+','+r.res.flatMap(x=>[x.cum,x.dd,x.n]).join(',')).join('\n')+'\n');
for(const r of rows) console.log(r.label.padEnd(44),r.res.map(x=>`${x.w} ${String(x.cum).padStart(7)}% dd${String(x.dd).padStart(4)} n${String(x.n).padStart(5)}`).join(' | '));
