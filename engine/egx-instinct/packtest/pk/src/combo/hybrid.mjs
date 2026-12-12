// Hybrid exits: signal exit plus a protective floor / hold limits.
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const OUT='/mnt/archil/buffy/work/egx-instinct/exit_sweep';
fs.mkdirSync(OUT,{recursive:true});
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const G={G11:'lnl+mso',G01:'dcmid+emax_50_200+radarS+rtx',G02:'blackflag+dcmid+radarT+rtx',G03:'dcmid+obvfc+rtx+volob',G04:'bayes_int+smctl+trendmagic',G05:'btm+scalp',G06:'ema73050200+rtx+smctl+trendmagic',G07:'ats+pac+volob',G08:'apex+smctl+trendmagic',G09:'ats+frama+obvfc',G10:'ats+bayes_int+blackflag+frama'};
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const W=[[2019,2023],[2024,2026]];
function score(tr){return W.map(([a,b])=>{const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});const m=metrics(ctx,sim,[a,b]);return {w:`${a}-${String(b).slice(2)}`,cum:+m.cum.toFixed(1),dd:+m.dd.toFixed(1),n:m.trades,win:+m.winRate.toFixed(0),mean:+m.meanPct.toFixed(2)};});}
const V=[
 {label:'base: signal any',o:{}},
 {label:'signal OR trail25',o:{variant:12,trailIdx:5}},
 {label:'signal OR trail20',o:{variant:12,trailIdx:4}},
 {label:'signal OR trail15',o:{variant:12,trailIdx:3}},
 {label:'signal OR BE-atr3',o:{variant:12,trailIdx:2}},
 {label:'min hold 3 bars',o:{variant:13,minHold:3}},
 {label:'min hold 5 bars',o:{variant:13,minHold:5}},
 {label:'min hold 10 bars',o:{variant:13,minHold:10}},
 {label:'max hold 40 bars',o:{variant:14,maxHold:40}},
 {label:'max hold 60 bars',o:{variant:14,maxHold:60}},
];
for(const g of Object.keys(G)){
  const keys=G[g].split('+'); const rows=[];
  for(const v of V){const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,...v.o});rows.push({exit:v.label,res:score(tr)});}
  fs.writeFileSync(`${OUT}/hyb_${g}.json`,JSON.stringify({group:g,rows},null,1));
  console.log(`\n== ${g}`);
  for(const r of rows) console.log(r.exit.padEnd(20),r.res.map(x=>`${x.w} ${String(x.cum).padStart(6)}% dd${String(x.dd).padStart(4)} n${String(x.n).padStart(4)} w${x.win}`).join(' | '));
}
