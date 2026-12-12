import fs from 'fs';
import { loadUniverse, tradesFor, simulate } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const keys='ema73050200+rtx+smctl+trendmagic'.split('+');
const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,variant:21,trailPct:0.25});
const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});
const op=sim.closed.filter(p=>p.open);
console.log('open at end:',op.length);
for(const p of op) console.log(' ',p.ticker,p.entryDate,'exitG',p.exitG,'calExit',ctx.cal[p.exitG],'openFlag',p.open);
let mx=0,day=null;
for(let g=0;g<ctx.G;g++){const c=sim.closed.filter(p=>p.entryG<=g&&p.exitG>g).length; if(c>mx){mx=c;day=ctx.cal[g];}}
console.log('max concurrent',mx,'on',day);
