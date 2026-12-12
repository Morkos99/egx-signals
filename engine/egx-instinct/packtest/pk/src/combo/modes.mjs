// 1) build lnl state caches for k1 0.6..1.4, run G11 in each mode
// 2) rerun the 11 groups without GPIM and NARE
import fs from 'fs';
import { loadUniverse, tradesFor, simulate, metrics } from './measure.mjs';
import { state as lnlState } from '../ports/p_lnl.mjs';
const ELIG='/mnt/archil/buffy/work/egx-instinct/elig3.csv';
const sets=new Map();
for(const line of fs.readFileSync(ELIG,'utf8').trim().split('\n').slice(1)){const p=line.trim().split(',');if(p[5]!=='TRUE')continue;if(!sets.has(p[0]))sets.set(p[0],new Set());sets.get(p[0]).add(p[1]);}
const ctx=await loadUniverse();
for(const st of ctx.stocks){const bad=new Uint8Array(st.n);for(let i=0;i<st.n;i++){const b=st.bars[i];if(b[5]===0&&b[1]===b[2]&&b[2]===b[3]&&b[3]===b[4])bad[i]=1;}st.bad=bad;}
const W=[[2019,2023],[2024,2026],[2017,2018]];
function score(tr,sub){return W.map(([a,b])=>{const sim=simulate(ctx,tr,{eligSets:sets,liqCap:0.05,wholeShares:true,feePct:0.0018,feeFlat:2});const m=metrics(ctx,sim,[a,b]);return {cum:+m.cum.toFixed(0),dd:+m.dd.toFixed(0),n:m.trades};});}
// build mode caches
for(const k1 of [0.6,0.8,1.0,1.2,1.4]){
  const parts=[]; let bytes=0;
  for(const st of ctx.prepped){ const arr=lnlState(st.bars,{k1,k2:1.0}); parts.push(Buffer.from(arr.buffer,arr.byteOffset,arr.length)); bytes+=st.n; }
  fs.writeFileSync(`state_cache/lnl${Math.round(k1*100)}.bin`,Buffer.concat(parts));
}
console.log('mode caches built');
for(const k1 of [0.6,0.8,1.0,1.2,1.4]){
  const key=`lnl${Math.round(k1*100)}`;
  const r=score(tradesFor(ctx,{keys:[key,'mso'],exitKeys:[key,'mso'],limitUp:0.195,sigExit:true}));
  console.log(`G11 lnl k1=${k1}:`, r.map(x=>`${x.cum}%/${x.dd}% n${x.n}`).join(' · '));
}
// exclusion of GPIM and NARE
const EX=new Set(['GPIM','NARE']);
const keep=new Set(ctx.stocks.map((s,i)=>i).filter(i=>!EX.has(ctx.stocks[i].t)));
const G={G01:'dcmid+emax_50_200+radarS+rtx',G02:'blackflag+dcmid+radarT+rtx',G03:'dcmid+obvfc+rtx+volob',G04:'bayes_int+smctl+trendmagic',G05:'btm+scalp',G06:'ema73050200+rtx+smctl+trendmagic',G07:'ats+pac+volob',G08:'apex+smctl+trendmagic',G09:'ats+frama+obvfc',G10:'ats+bayes_int+blackflag+frama',G11:'lnl+mso'};
console.log('\nبدون GPIM وNARE:');
for(const g of Object.keys(G)){
  const keys=G[g].split('+');
  const tr=tradesFor(ctx,{keys,exitKeys:keys,limitUp:0.195,sigExit:true}).filter(t=>keep.has(t.si));
  const r=score(tr);
  console.log(` ${g}  ${r[0].cum}%/${r[0].dd}% · ${r[1].cum}%/${r[1].dd}% · ${r[2].cum}%/${r[2].dd}%`);
}
